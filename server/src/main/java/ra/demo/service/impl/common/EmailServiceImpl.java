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

    @Override
    public void sendOtpEmail(String toEmail, String otpCode) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom("trithang2006vn@gmail.com");
            message.setTo(toEmail);
            message.setSubject("Mã xác thực OTP - Cấp lại mật khẩu");
            message.setText("Xin chào,\n\nMã xác thực OTP của bạn là: " + otpCode + "\n\nMã này sẽ hết hạn trong 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\nTrân trọng,\nĐội ngũ hỗ trợ.");
            
            mailSender.send(message);
        } catch (Exception e) {
            System.err.println(">>> ⚠️ [EmailService] SMTP send failed: " + e.getMessage() + ". OTP for " + toEmail + " IS: " + otpCode);
        }
    }

    @Override
    public void sendRegisterOtpEmail(String toEmail, String otpCode) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom("trithang2006vn@gmail.com");
            message.setTo(toEmail);
            message.setSubject("Mã xác thực OTP - Đăng ký tài khoản");
            message.setText("Xin chào,\n\nCảm ơn bạn đã đăng ký tài khoản.\n\nMã xác thực OTP của bạn là: " + otpCode + "\n\nMã này sẽ hết hạn trong 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.\n\nTrân trọng,\nĐội ngũ hỗ trợ.");
            
            mailSender.send(message);
        } catch (Exception e) {
            System.err.println(">>> ⚠️ [EmailService] SMTP send failed: " + e.getMessage() + ". REGISTER OTP FOR " + toEmail + " IS: " + otpCode);
        }
    }
}
