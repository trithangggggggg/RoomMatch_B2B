package ra.demo.service.impl.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.SimpleMailMessage;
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
    public void sendCode(String destination, String action, String code) {
        var message = new SimpleMailMessage();
        if (sender != null && !sender.isBlank()) message.setFrom(sender);
        message.setTo(destination);
        message.setSubject("Trozi | Xác minh bảo mật");
        message.setText("Mã xác minh để " + action + ": " + code +
                "\nMã có hiệu lực 5 phút. Không chia sẻ mã. Nếu bạn không yêu cầu, hãy đổi mật khẩu ngay.");
        try {
            mailSender.send(message);
        } catch (RuntimeException ex) {
            // Mail exception messages can contain recipients and message bodies.
            String reference = java.util.UUID.randomUUID().toString().substring(0, 8);
            Throwable cause = org.springframework.core.NestedExceptionUtils.getMostSpecificCause(ex);
            log.warn("OTP delivery failed ref={} type={} cause={} senderConfigured={}", reference,
                    ex.getClass().getSimpleName(), cause.getClass().getSimpleName(), sender != null && !sender.isBlank());
            throw new IllegalStateException("Không thể gửi email xác minh. Vui lòng thử lại sau. Mã lỗi " + reference);
        }
    }
}
