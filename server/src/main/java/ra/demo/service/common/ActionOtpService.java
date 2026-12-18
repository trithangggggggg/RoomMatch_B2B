package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.ActionChallenge;
import ra.demo.model.entity.User;
import ra.demo.model.enums.OtpPurpose;
import ra.demo.repository.ActionChallengeRepository;
import ra.demo.security.AccountMac;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ActionOtpService {
    private final ActionChallengeRepository challenges;
    private final EmailService mail;
    private final AccountMac mac;
    private final SecureRandom random = new SecureRandom();

    public boolean trusted(User user, String cookie) {
        if (cookie == null || !cookie.matches("[0-9]{10}\\.[A-Za-z0-9_-]{43}")) return false;
        String expiry = cookie.substring(0, 10);
        return Long.parseLong(expiry) > Instant.now().getEpochSecond()
                && mac.matches(mac.sign("browser", mac.stamp(user), expiry), cookie.substring(11));
    }

    public String remember(User user) {
        String expiry = Long.toString(Instant.now().plusSeconds(30L * 86400).getEpochSecond());
        return expiry + "." + mac.sign("browser", mac.stamp(user), expiry);
    }

    // Callers hold a write lock on the account throughout verification and mutation.
    @Transactional(propagation = Propagation.MANDATORY, noRollbackFor = OtpPrompt.class)
    public void require(User user, OtpPurpose purpose, String code, String... fields) {
        if ((purpose == OtpPurpose.REGISTER || purpose == OtpPurpose.RESET_PASSWORD)
                && (code == null || code.isBlank())) throw new OtpPrompt("Vui lòng nhập mã xác minh.", false);
        process(user, purpose, code, fields);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void issue(User user, OtpPurpose purpose) {
        if (purpose != OtpPurpose.REGISTER && purpose != OtpPurpose.RESET_PASSWORD)
            throw new IllegalArgumentException("Thao tác không hỗ trợ.");
        process(user, purpose, null);
    }

    private void process(User user, OtpPurpose purpose, String code, String... fields) {
        boolean next = purpose == OtpPurpose.VERIFY_NEW_EMAIL;
        String destination = next ? fields[0] : user.getEmail();
        String key = user.getId() + ":" + purpose;
        String binding = mac.sign(key, mac.stamp(user), mac.sign(fields));
        ActionChallenge row = challenges.findById(key).orElseGet(ActionChallenge::new);
        Instant now = Instant.now();
        boolean active = row.getDigest() != null && now.isBefore(row.getExpiresAt())
                && binding.equals(row.getBinding());

        if (code != null && !code.isBlank()) {
            if (!active) throw new OtpPrompt("Mã không còn hiệu lực. Hãy yêu cầu mã mới.", next, row, destination);
            if (!mac.matches(row.getDigest(), mac.sign("otp", binding, code))) {
                row.setAttempts(row.getAttempts() + 1);
                if (row.getAttempts() >= 5) {
                    row.setDigest(null);
                    throw new OtpPrompt("Đã nhập sai 5 lần. Hãy yêu cầu mã mới.", next, row, destination);
                }
                throw new OtpPrompt("Mã chưa đúng. Còn " + (5 - row.getAttempts()) + " lần thử.", next, row, destination);
            }
            row.setDigest(null);
            return;
        }

        if (row.getSentAt() != null && now.isBefore(row.getSentAt().plusSeconds(60))) {
            throw new OtpPrompt(active ? "Dùng mã vừa gửi hoặc đợi 60 giây để gửi lại."
                    : "Vui lòng đợi 60 giây trước khi gửi mã mới.", next, row, destination);
        }
        if (row.getWindowStart() == null || !now.isBefore(row.getWindowStart().plusSeconds(900))) {
            row.setWindowStart(now);
            row.setSent(0);
        }
        if (row.getSent() >= 5) throw new OtpPrompt("Đã đạt giới hạn 5 mã trong 15 phút.", next, row, destination);

        String otp = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        row.setActionKey(key);
        row.setSent(row.getSent() + 1);
        row.setSentAt(now);
        row.setExpiresAt(now.plusSeconds(300));
        row.setAttempts(0);
        row.setBinding(binding);
        row.setDigest(mac.sign("otp", binding, otp));
        challenges.save(row);

        String action = switch (purpose) {
            case REGISTER -> "đăng ký tài khoản";
            case RESET_PASSWORD -> "đặt lại mật khẩu";
            case LOGIN_DEVICE -> "đăng nhập trên trình duyệt mới";
            case CHANGE_PASSWORD -> "đổi mật khẩu";
            case CHANGE_BANK -> "đổi tài khoản nhận tiền sang " + fields[0] + " ••••" +
                    fields[1].substring(fields[1].length() - 4);
            case CHANGE_EMAIL -> "đổi email sang " + fields[0];
            case VERIFY_NEW_EMAIL -> "xác minh email mới";
            default -> throw new IllegalArgumentException("Thao tác không hỗ trợ.");
        };
        mail.sendCode(destination, purpose, action, otp);
        if (purpose == OtpPurpose.REGISTER || purpose == OtpPurpose.RESET_PASSWORD) return;
        throw new OtpPrompt(next ? "Nhập mã vừa gửi đến email mới." : "Nhập mã vừa gửi đến email tài khoản.", next, row, destination);
    }
}
