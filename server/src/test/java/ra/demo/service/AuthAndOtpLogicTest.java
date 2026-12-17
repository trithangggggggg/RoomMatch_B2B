package ra.demo.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import ra.demo.model.dto.request.TokenRefreshRequest;
import ra.demo.model.entity.RefreshToken;
import ra.demo.model.entity.User;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.UserService;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class AuthAndOtpLogicTest {

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenService refreshTokenService;

    @Autowired
    private PasswordEncoder passwordEncoder;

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
