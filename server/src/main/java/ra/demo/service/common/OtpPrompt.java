package ra.demo.service.common;

import org.springframework.http.ResponseEntity;
import java.util.Map;

// The caller commits only the challenge or failed attempt, before any protected write.
public class OtpPrompt extends RuntimeException {
    private final boolean newAddress;

    public OtpPrompt(String message, boolean newAddress) {
        super(message);
        this.newAddress = newAddress;
    }

    public ResponseEntity<?> response() {
        return ResponseEntity.accepted().body(Map.of("otpRequired", true, "message", getMessage(),
                "newAddress", newAddress));
    }
}
