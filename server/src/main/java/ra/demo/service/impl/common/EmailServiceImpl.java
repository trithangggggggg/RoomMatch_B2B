package ra.demo.service.impl.common;

import org.springframework.beans.factory.annotation.Autowired;
import jakarta.mail.MessagingException;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.web.util.HtmlUtils;
import ra.demo.model.enums.OtpPurpose;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import ra.demo.service.common.EmailService;

@Service
public class EmailServiceImpl implements EmailService {

    @Autowired
    private JavaMailSender mailSender;

    @org.springframework.beans.factory.annotation.Value("${spring.mail.username}")
    private String sender;

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(EmailServiceImpl.class);

    @Override
    public void sendCode(String destination, OtpPurpose purpose, String action, String code) {
        String title = switch (purpose) {
            case REGISTER -> "Xác minh đăng ký";
            case LOGIN_DEVICE -> "Xác minh đăng nhập";
            case RESET_PASSWORD -> "Đặt lại mật khẩu";
            case CHANGE_PASSWORD -> "Đổi mật khẩu";
            case CHANGE_EMAIL -> "Đổi địa chỉ email";
            case VERIFY_NEW_EMAIL -> "Xác minh email mới";
            case CHANGE_BANK -> "Đổi tài khoản nhận tiền";
        };
        String warning = "Không chia sẻ mã này với bất kỳ ai, kể cả nhân viên Trozi. Nếu bạn không yêu cầu, hãy bỏ qua email và kiểm tra bảo mật tài khoản.";
        String plain = title + "\nMã xác minh để " + action + ": " + code + "\nMã có hiệu lực 5 phút. " + warning;
        String html = """
                <html lang="vi"><body style="margin:0;background:#f1f8f4;font:16px/1.55 Arial,sans-serif;color:#132b23">
                <div style="display:none;max-height:0;overflow:hidden">Yêu cầu xác minh trên Trozi. Mã có hiệu lực 5 phút. Không chia sẻ mã với bất kỳ ai.</div>
                <div style="max-width:460px;margin:24px auto;padding:28px;border-radius:16px;background:white;border-top:5px solid #117445">
                <img src="https://trozi.io.vn/trozi-logo.png" width="94" alt="Trozi">
                <h2>%s</h2><p>Dùng mã sau để %s.</p>
                <div dir="ltr" style="font:bold 32px monospace;text-align:center;letter-spacing:6px;color:#075633;background:#e4f6eb;padding:18px;border-radius:12px">%s</div>
                <p>Mã có hiệu lực <b>5 phút</b>. Chỉ sử dụng mã mới nhất.</p>
                <p style="color:#475d55;font-size:14px;border-top:1px solid #d7e7de;padding-top:16px">%s</p>
                </div></body></html>
                """.formatted(title, HtmlUtils.htmlEscape(action), code, warning);
        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_MIXED, "UTF-8");
            if (sender != null && !sender.isBlank()) helper.setFrom(sender);
            helper.setTo(destination);
            helper.setSubject("Trozi | " + title);
            helper.setText(plain, html);
            mailSender.send(message);
        } catch (MessagingException | RuntimeException ex) {
            // Mail exception messages can contain recipients and message bodies.
            String reference = java.util.UUID.randomUUID().toString().substring(0, 8);
            Throwable cause = org.springframework.core.NestedExceptionUtils.getMostSpecificCause(ex);
            log.warn("OTP delivery failed ref={} type={} cause={} senderConfigured={}", reference,
                    ex.getClass().getSimpleName(), cause.getClass().getSimpleName(), sender != null && !sender.isBlank());
            throw new IllegalStateException("Không thể gửi email xác minh. Vui lòng thử lại sau. Mã lỗi " + reference);
        }
    }
}
