package ra.demo.service.common;

import ra.demo.model.enums.OtpPurpose;

public interface EmailService {
    void sendCode(String destination, OtpPurpose purpose, String action, String code);
}
