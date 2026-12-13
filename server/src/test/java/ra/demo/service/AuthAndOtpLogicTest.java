package ra.demo.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import ra.demo.model.dto.request.TokenRefreshRequest;
import ra.demo.model.dto.request.VerifyOtpRequest;
import ra.demo.model.entity.OTPVerification;
import ra.demo.model.entity.RefreshToken;
import ra.demo.model.entity.User;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.OtpPurpose;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.OTPVerificationRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.UserService;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class AuthAndOtpLogicTest {

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OTPVerificationRepository otpVerificationRepository;

    @Autowired
    private RefreshTokenService refreshTokenService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void wrongOtp_shouldPersistAttemptIncrementWithoutRollback() {
        String email = "otp.test@roommatch.vn";
        otpVerificationRepository.deleteAll();

        otpVerificationRepository.save(OTPVerification.builder()
                .email(email)
                .otpCode("654321")
                .purpose(OtpPurpose.RESET_PASSWORD)
                .expiredAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .build());

        VerifyOtpRequest wrongReq = new VerifyOtpRequest();
        wrongReq.setEmail(email);
        wrongReq.setOtpCode("000000");
        wrongReq.setNewPassword("NewPass@123");

        assertThrows(RuntimeException.class, () -> userService.verifyOtp(wrongReq));

        OTPVerification updated = otpVerificationRepository
                .findByEmailAndPurpose(email, OtpPurpose.RESET_PASSWORD)
                .orElseThrow();
        assertEquals(1, updated.getAttempts(), "Failed OTP attempt must be persisted and not rolled back");
    }

    @Test
    void registerOtp_cannotBeReusedForPasswordReset() {
        String email = "otp.purpose@roommatch.vn";
        otpVerificationRepository.deleteAll();

        otpVerificationRepository.save(OTPVerification.builder()
                .email(email)
                .otpCode("112233")
                .purpose(OtpPurpose.REGISTER)
                .expiredAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .build());

        VerifyOtpRequest resetReq = new VerifyOtpRequest();
        resetReq.setEmail(email);
        resetReq.setOtpCode("112233");
        resetReq.setNewPassword("NewPass@123");

        assertThrows(RuntimeException.class, () -> userService.verifyOtp(resetReq));
    }

    @Test
    void adminCannotDowngradeSelfToTenant() {
        User admin = userRepository.findByEmail("admin.guard@roommatch.vn")
                .orElseGet(() -> userRepository.save(User.builder()
                        .fullName("Admin Guard")
                        .email("admin.guard@roommatch.vn")
                        .phoneNumber("0988000333")
                        .password(passwordEncoder.encode("12345678"))
                        .role(UserRole.ADMIN)
                        .status(UserStatus.ACTIVE)
                        .ekycStatus(EkycStatus.VERIFIED)
                        .build()));

        assertThrows(RuntimeException.class, () -> userService.downgradeRoleToTenant(admin.getEmail()));
    }

    @Test
    void lockedUser_cannotRefreshTokenAndTokenGetsRevoked() {
        User locked = userRepository.findByEmail("locked.refresh@roommatch.vn")
                .orElseGet(() -> userRepository.save(User.builder()
                        .fullName("Locked Refresh")
                        .email("locked.refresh@roommatch.vn")
                        .phoneNumber("0988000444")
                        .password(passwordEncoder.encode("12345678"))
                        .role(UserRole.TENANT)
                        .status(UserStatus.LOCKED)
                        .ekycStatus(EkycStatus.UNVERIFIED)
                        .build()));

        RefreshToken rt = refreshTokenService.createRefreshToken(locked.getId());
        TokenRefreshRequest req = new TokenRefreshRequest();
        req.setRefreshToken(rt.getToken());

        assertThrows(RuntimeException.class, () -> userService.refreshToken(req));
        assertTrue(refreshTokenService.findByToken(rt.getToken()).isEmpty(),
                "Refresh token of locked user must be revoked");
    }
}
