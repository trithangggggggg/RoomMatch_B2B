package ra.demo.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    private JwtTokenProvider jwtTokenProvider;

    @BeforeEach
    void setUp() {
        jwtTokenProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(jwtTokenProvider, "jwtSecret",
                "SuperSecretTestJWTKeyForRoomMatchUnitTesting2026Minimum32Bytes!");
        ReflectionTestUtils.setField(jwtTokenProvider, "jwtExpiration", 3600000L);
        jwtTokenProvider.init();
    }

    @Test
    void generateAndValidateToken_shouldSucceedAndExtractEmail() {
        String token = jwtTokenProvider.generateToken("tenant@roommatch.vn");

        assertNotNull(token);
        assertTrue(jwtTokenProvider.validateToken(token));
        assertEquals("tenant@roommatch.vn", jwtTokenProvider.getEmailFromJWT(token));
    }

    @Test
    void validateToken_shouldRejectTamperedOrMalformedToken() {
        String token = jwtTokenProvider.generateToken("tenant@roommatch.vn");
        String tampered = token.substring(0, token.length() - 4) + "XXXX";

        assertFalse(jwtTokenProvider.validateToken(tampered));
        assertFalse(jwtTokenProvider.validateToken("not.a.jwt"));
        assertFalse(jwtTokenProvider.validateToken(""));
    }

    @Test
    void validateToken_shouldRejectExpiredToken() {
        ReflectionTestUtils.setField(jwtTokenProvider, "jwtExpiration", -1000L);
        String expiredToken = jwtTokenProvider.generateToken("expired@roommatch.vn");

        assertFalse(jwtTokenProvider.validateToken(expiredToken));
    }
}
