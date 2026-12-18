package ra.demo.service.common;

import org.springframework.http.ResponseEntity;
import java.util.Map;
import java.time.Instant;
import ra.demo.model.entity.ActionChallenge;

// The caller commits only the challenge or failed attempt, before any protected write.
public class OtpPrompt extends RuntimeException {
    private final boolean newAddress;

    public OtpPrompt(String message, boolean newAddress) {
        super(message);
        this.newAddress = newAddress;
    }

    private long expiresIn;
    private long resendIn;
    private String destination = "";

    public OtpPrompt(String message, boolean newAddress, ActionChallenge row, String address) {
        this(message, newAddress);
        long now = Instant.now().getEpochSecond();
        if (row.getDigest() != null) expiresIn = Math.max(0, row.getExpiresAt().getEpochSecond() - now);
        if (row.getSentAt() != null) resendIn = Math.max(0, row.getSentAt().getEpochSecond() + 60 - now);
        if (row.getSent() >= 5) resendIn = Math.max(resendIn, row.getWindowStart().getEpochSecond() + 900 - now);
        if (address != null && address.indexOf('@') > 0)
            destination = address.charAt(0) + "***" + address.substring(address.indexOf('@'));
    }

    public ResponseEntity<?> response() {
        return ResponseEntity.accepted().body(Map.of("otpRequired", true, "message", getMessage(),
                "newAddress", newAddress, "destination", destination, "expiresIn", expiresIn, "resendIn", resendIn));
    }
}
