package ra.demo.service.common;

public interface EmailService {
    void sendCode(String destination, String action, String code);
}
