package ra.demo.service.common;

import java.util.Locale;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.security.IdentityCrypto;
import ra.demo.service.RefreshTokenService;
import static ra.demo.security.IdentityCrypto.*;

@Service
@Transactional
@RequiredArgsConstructor
public class IdentityService {
    private final IdentityCrypto crypto;
    private final BlacklistedIdentityRepository blacklist;
    private final UserRepository users;
    private final RoomRepository rooms;
    private final RefreshTokenService tokens;
    private final AuditLogService audit;

    // An already verified account may have saved the same bank number before a ban.
    @Transactional(readOnly = true)
    public Set<Long> blockedRecipients(Collection<User> recipients) {
        Set<Long> blocked = new HashSet<>();
        var hashes = new HashMap<Long, Set<String>>();
        var lookup = new HashSet<String>();
        for (User owner : recipients) {
            if (owner.getStatus() != UserStatus.ACTIVE) blocked.add(owner.getId());
            if (hashes.containsKey(owner.getId())) continue;
            var keys = new HashSet<String>();
            keys.add(crypto.cardHash(owner.getIdCardNumber()));
            keys.add(crypto.bankHash(owner.getBankName(), owner.getBankAccountNumber()));
            keys.remove(null);
            hashes.put(owner.getId(), keys);
            lookup.addAll(keys);
        }
        if (!lookup.isEmpty()) {
            var banned = blacklist.blockedHashes(lookup);
            hashes.forEach((id, keys) -> {
                if (keys.stream().anyMatch(banned::contains)) blocked.add(id);
            });
        }
        return blocked;
    }

    public void requireRecipient(User owner) {
        if (!blockedRecipients(List.of(owner)).isEmpty())
            throw new CustomException("Tài khoản nhận tiền đang bị khóa. Vui lòng liên hệ Sàn để đối soát.", 409);
    }

    public void checkBank(String bankName, String number) {
        checkBlacklist(null, crypto.bankHash(bankName, number));
    }

    private void checkBlacklist(String card, String bank) {
        if ((card != null && blacklist.existsByIdentityHash(card)) || (bank != null && blacklist.existsByIdentityHash(bank)))
            throw new CustomException("Định danh hoặc tài khoản nhận tiền đã bị khóa. Vui lòng liên hệ quản trị viên.", 409);
    }

    public void check(User user, boolean verifying) {
        String card = crypto.cardHash(user.getIdCardNumber());
        checkBlacklist(card, crypto.bankHash(user.getBankName(), user.getBankAccountNumber()));
        if (verifying) checkedCard(user.getIdCardNumber());
        if (card != null && (verifying || user.getEkycStatus() == EkycStatus.VERIFIED)
                && users.existsByIdCardHashAndStatusAndEkycStatusAndIdNot(card, UserStatus.ACTIVE, EkycStatus.VERIFIED, user.getId()))
            throw new CustomException("Giấy tờ này đã được xác minh trên tài khoản đang hoạt động.", 409);
    }

    public void updateBank(User user, String bank, String number, String holder) {
        String code = bankCode(bank);
        String account = compact(number);
        if (!code.matches("MB|VCB|TCB|ACB|BIDV|VIETINBANK|TPB|VPBANK|SACOMBANK|VIB|SHB|HDB|OCB")
                || !account.matches("[A-Z0-9]{4,30}") || holder == null || holder.isBlank() || holder.length() > 100)
            throw new CustomException("Thông tin tài khoản ngân hàng chưa hợp lệ.", 400);
        user.setBankName(code.toLowerCase(Locale.ROOT));
        user.setBankAccountNumber(account);
        user.setBankAccountName(holder.strip());
        check(user, false);
    }

    public void changeStatus(String actor, Long id, UserStatus status) {
        User user = locked(id);
        if (actor.equalsIgnoreCase(user.getEmail())) throw new CustomException("Không thể tự thay đổi trạng thái.", 403);
        if (status == UserStatus.PENDING && user.getStatus() != UserStatus.PENDING)
            throw new CustomException("Không thể chuyển tài khoản về chờ đăng ký.", 409);
        if (status == UserStatus.ACTIVE) check(user, false);
        user.setStatus(status);
        if (status != UserStatus.ACTIVE) tokens.deleteByUserId(id);
        audit.record(actor, "CHANGE_USER_STATUS", "User", id, status.name());
    }

    public void ban(String actor, Long id, String reason) {
        User user = locked(id);
        if (user.getRole() == UserRole.ADMIN || user.getEmail().equalsIgnoreCase(actor))
            throw new CustomException("Không thể khóa định danh quản trị viên.", 403);
        if (reason == null || reason.isBlank() || reason.length() > 1000)
            throw new CustomException("Vui lòng nhập lý do khóa từ 1 đến 1.000 ký tự.", 400);
        String card = compact(user.getIdCardNumber());
        String account = compact(user.getBankAccountNumber());
        String clean = compact(reason);
        if ((!card.isEmpty() && clean.contains(card)) || (!account.isEmpty() && clean.contains(account)))
            throw new CustomException("Không ghi CCCD hoặc số tài khoản trong lý do khóa.", 400);
        String cardHash = crypto.cardHash(card);
        String bankHash = crypto.bankHash(user.getBankName(), account);
        if (cardHash == null && bankHash == null)
            throw new CustomException("Tài khoản chưa có CCCD hoặc thông tin ngân hàng để khóa định danh.", 409);
        add(user, actor, reason.strip(), IdentityType.ID_CARD, cardHash, card);
        add(user, actor, reason.strip(), IdentityType.BANK_ACCOUNT, bankHash, account);
        user.setStatus(UserStatus.LOCKED);
        rooms.findAllByLandlord(user).forEach(room -> room.setStatus(RoomStatus.INACTIVE));
        tokens.deleteByUserId(id);
        audit.record(actor, "BAN_IDENTITY", "User", id, reason.strip());
    }

    private User locked(Long id) {
        return users.findLockedById(id).orElseThrow(() -> new CustomException("Không tìm thấy tài khoản.", 404));
    }

    private void add(User user, String actor, String reason, IdentityType type, String hash, String value) {
        if (hash == null || blacklist.existsByIdentityHash(hash)) return;
        int suffix = Math.min(4, value.length() / 2);
        String preview = (value.length() >= 12 ? value.substring(0, 4) : "") + "****" + value.substring(value.length() - suffix);
        blacklist.save(BlacklistedIdentity.builder().identityType(type).identityHash(hash).maskedPreview(preview)
                .reason(reason).originalUserId(user.getId()).bannedByAdmin(actor).build());
    }

    @Transactional(readOnly = true)
    public Page<BlacklistedIdentity> list(Pageable page) {
        return blacklist.findAll(page);
    }

    public void remove(String actor, Long id) {
        var entry = blacklist.findById(id).orElseThrow(() -> new CustomException("Không tìm thấy định danh.", 404));
        blacklist.delete(entry);
        audit.record(actor, "UNBAN_IDENTITY", "BlacklistedIdentity", id,
                entry.getIdentityType().name() + " · User #" + entry.getOriginalUserId());
    }
}
