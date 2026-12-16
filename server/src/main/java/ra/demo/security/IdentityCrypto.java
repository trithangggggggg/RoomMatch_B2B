package ra.demo.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import ra.demo.exception.CustomException;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import static java.nio.charset.StandardCharsets.UTF_8;

@Component
public final class IdentityCrypto {
    private static final String PREFIX = "gcm1:";
    private static final byte[] CONTEXT = "roommatch/users/id_card_number/v1".getBytes(UTF_8);
    private final SecureRandom random = new SecureRandom();
    private final SecretKeySpec hmacKey;
    private final SecretKeySpec encryptionKey;

    public IdentityCrypto(@Value("${app.identity.pepper}") String pepper) {
        if (pepper == null || pepper.isBlank() || pepper.getBytes(UTF_8).length < 32)
            throw new IllegalStateException("APP_IDENTITY_PEPPER must be a stable secret of at least 32 bytes");
        hmacKey = new SecretKeySpec(pepper.getBytes(UTF_8), "HmacSHA256");
        encryptionKey = new SecretKeySpec(mac("roommatch/encryption/users/id_card_number/v1"), "AES");
    }

    private byte[] mac(String input) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(hmacKey);
            return mac.doFinal(input.getBytes(UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC unavailable", e);
        }
    }

    public static String compact(String value) {
        return value == null ? "" : Normalizer.normalize(value, Normalizer.Form.NFKC)
                .toUpperCase(Locale.ROOT).replaceAll("[\\p{Z}\\s.\\-]", "");
    }

    public static String checkedCard(String value) {
        String card = compact(value);
        if (!card.matches("[0-9]{9}([0-9]{3})?"))
            throw new CustomException("Vui lòng nhập đúng số CMND 9 số hoặc CCCD 12 số.", 400);
        return card;
    }

    public static String bankCode(String value) {
        String code = compact(value);
        return switch (code) {
            case "VIETCOMBANK", "970436" -> "VCB";
            case "MBBANK", "970422" -> "MB";
            case "TECHCOMBANK", "970407" -> "TCB";
            case "TPBANK", "970423" -> "TPB";
            case "HDBANK", "970437" -> "HDB";
            case "CTG", "ICB", "970415" -> "VIETINBANK";
            case "VPB", "970432" -> "VPBANK";
            case "STB", "970403" -> "SACOMBANK";
            case "970416" -> "ACB";
            case "970418" -> "BIDV";
            case "970441" -> "VIB";
            case "970443" -> "SHB";
            case "970448" -> "OCB";
            default -> code;
        };
    }

    public String cardHash(String value) {
        String card = compact(value);
        return card.isEmpty() ? null : HexFormat.of().formatHex(mac("ID_CARD:" + card));
    }

    public String bankHash(String bank, String account) {
        String code = bankCode(bank);
        String number = compact(account);
        return code.isEmpty() || number.isEmpty() ? null
                : HexFormat.of().formatHex(mac("BANK_ACCOUNT:" + code + ":" + number));
    }

    public String signalHash(String type, String value) {
        return value == null || value.isBlank() ? null
                : HexFormat.of().formatHex(mac("CASHBACK:" + type + ":" + value.toLowerCase(Locale.ROOT)));
    }

    public String encrypt(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            byte[] nonce = new byte[12];
            random.nextBytes(nonce);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey, new GCMParameterSpec(128, nonce));
            cipher.updateAAD(CONTEXT);
            byte[] encrypted = cipher.doFinal(value.getBytes(UTF_8));
            return PREFIX + Base64.getEncoder().encodeToString(ByteBuffer.allocate(nonce.length + encrypted.length)
                    .put(nonce).put(encrypted).array());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Không thể mã hóa CCCD.", e);
        }
    }

    public String decrypt(String value) {
        if (value == null || value.isBlank()) return null;
        if (!value.startsWith(PREFIX)) {
            // Legacy plaintext only. A damaged envelope cannot silently become a new identifier.
            if (value.length() <= 20 && !value.contains(":")) return value;
            throw new IllegalStateException("Định dạng CCCD lưu trữ không hợp lệ.");
        }
        try {
            byte[] data = Base64.getDecoder().decode(value.substring(PREFIX.length()));
            if (data.length < 29) throw new IllegalArgumentException();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, encryptionKey, new GCMParameterSpec(128, data, 0, 12));
            cipher.updateAAD(CONTEXT);
            return new String(cipher.doFinal(data, 12, data.length - 12), UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Không giải mã được CCCD. Kiểm tra khóa định danh và dữ liệu.");
        }
    }
}
