package ra.demo.service.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZonedDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.PlatformSettingsRepository;
import ra.demo.security.IdentityCrypto;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class CashbackService {
    private final PlatformSettingsService settings;
    private final PlatformSettingsRepository repository;
    private final InvoiceRepository invoices;
    private final IdentityCrypto crypto;
    private final AuditLogService audit;

    public void prepareDraft(Contract draft, boolean displayedCommercialFees) {
        boolean commercial = settings.current().isCommercialFeesEnabled();
        if (displayedCommercialFees != commercial)
            throw new CustomException("Biểu phí đã thay đổi. Vui lòng mở lại mẫu hợp đồng để kiểm tra phí.", 409);
        draft.setCommercialFeesEnabled(commercial);
        if (commercial) {
            // Keep the reason only. Editing phone or bank details before signing must not erase a match.
            draft.setDraftingOverlap(identityOverlap(draft));
            if (draft.getDraftingOverlap() != null) return;
            Signals signals = currentSignals();
            draft.setDraftingIpHash(signals.ip());
            draft.setDraftingDeviceHash(signals.device());
        }
    }

    // Called once at signing, in the same transaction as inserting the first invoice.
    public void apply(Invoice invoice) {
        Contract contract = invoice.getContract();
        if (!contract.isCommercialFeesEnabled() || !Boolean.TRUE.equals(invoice.getIsFirstInvoice())
                || !"PLATFORM".equals(invoice.getPaymentRecipient()) || invoice.getId() != null
                || invoice.getTenantCashbackAmount() != 0) return;

        // Serialize eligibility check + reservation across nodes, even across accounts with the same ID.
        PlatformSettings policy = repository.findLockedById(PlatformSettings.ID).orElseThrow();
        if (!policy.isCommercialFeesEnabled() || !policy.isCashbackEnabled()) return;
        User tenant = contract.getTenant();
        String reason = risk(contract, currentSignals());
        if (reason != null) {
            audit.record("SYSTEM", "CASHBACK_BLOCKED", "Contract", contract.getId(),
                    "Khách #" + tenant.getId() + " · Chủ trọ #" + contract.getLandlord().getId() + " · " + reason);
            return;
        }

        var now = ZonedDateTime.now(PaymentTerms.ZONE);
        if (invoices.hasRecentCashback(tenant.getId(), tenant.getIdCardHash(), now.toInstant())) return;
        long fee = invoice.getPlatformCommissionAmount().longValue();
        // Do not promise a minimum gift that exceeds the actual fee after the reputation discount.
        if (fee < policy.getCashbackMin()) return;
        long share = policy.getCashbackRateOfCommission().multiply(BigDecimal.valueOf(fee))
                .setScale(0, RoundingMode.HALF_UP).longValueExact();
        long gift = Math.clamp(share, policy.getCashbackMin(), policy.getCashbackMax());
        invoice.setTenantCashbackAmount(gift);
        invoice.setCashbackCardHash(tenant.getIdCardHash());
        invoice.setCashbackEligibleAt(now.plusMonths(6).toInstant());
        invoice.setTotalAmount(invoice.getTotalAmount() - gift);
        // The landlord payout was fixed before the platform-funded discount.
    }

    private String identityOverlap(Contract contract) {
        User tenant = contract.getTenant();
        User owner = contract.getLandlord();
        String card = tenant.getIdCardHash();
        if (tenant.getId().equals(owner.getId())) return "Trùng tài khoản";
        if (same(card, owner.getIdCardHash()) || same(card, crypto.cardHash(contract.getLandlordCmnd())))
            return "Trùng CCCD";
        if (same(phone(tenant), phone(owner))) return "Trùng số điện thoại";
        if (same(crypto.bankHash(tenant.getBankName(), tenant.getBankAccountNumber()),
                crypto.bankHash(owner.getBankName(), owner.getBankAccountNumber())))
            return "Trùng tài khoản ngân hàng";
        return null;
    }

    private String risk(Contract contract, Signals signing) {
        if (contract.getDraftingOverlap() != null) return contract.getDraftingOverlap() + " khi lập dự thảo";
        String overlap = identityOverlap(contract);
        if (overlap != null) return overlap;
        User tenant = contract.getTenant();
        User owner = contract.getLandlord();
        String card = tenant.getIdCardHash();
        if (card == null || owner.getIdCardHash() == null || tenant.getStatus() != UserStatus.ACTIVE
                || tenant.getEkycStatus() != EkycStatus.VERIFIED || owner.getEkycStatus() != EkycStatus.VERIFIED)
            return "Chưa đủ thông tin định danh đã xác minh";
        if (contract.getTenantCmnd() != null && !card.equals(crypto.cardHash(contract.getTenantCmnd())))
            return "Định danh khách đã thay đổi sau khi lập dự thảo";
        if (same(signing.device(), contract.getDraftingDeviceHash())) return "Cùng thiết bị lập và ký hợp đồng";
        // A shared network alone is a weak signal. Only flag an unusually fast handoff on the same IP.
        if (same(signing.ip(), contract.getDraftingIpHash()) && contract.getCreatedAt() != null
                && contract.getCreatedAt().isAfter(LocalDateTime.now().minusMinutes(15)))
            return "Cùng IP lập và ký trong 15 phút";
        return null;
    }

    private boolean same(String a, String b) {
        return a != null && !a.isBlank() && a.equals(b);
    }

    private String phone(User user) {
        String digits = IdentityCrypto.compact(user.getPhoneNumber()).replaceAll("[^0-9]", "");
        return digits.replaceFirst("^(?:0084|84)0?(?=[0-9]{9}$)", "0");
    }

    private record Signals(String ip, String device) {}

    private Signals currentSignals() {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs))
            return new Signals(null, null);
        var request = attrs.getRequest();
        String ip = request.getRemoteAddr();
        if ("127.0.0.1".equals(ip) || "::1".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip)) ip = null;
        String device = request.getHeader("X-RoomMatch-Device");
        if (device != null && !device.matches("[a-fA-F0-9]{32}")) device = null;
        return new Signals(crypto.signalHash("IP", ip), crypto.signalHash("DEVICE", device));
    }
}
