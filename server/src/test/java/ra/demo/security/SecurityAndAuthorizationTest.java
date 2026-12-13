package ra.demo.security;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import ra.demo.model.entity.User;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.UserRepository;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAndAuthorizationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void publicEndpoints_shouldBeAccessibleWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/api/amenities"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/rooms?size=5"))
                .andExpect(status().isOk());

        // Public review endpoint must not leak CCCD / bank PII
        mockMvc.perform(get("/api/reviews/room/1"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("idCardFront"))))
                .andExpect(content().string(not(containsString("idCardBack"))))
                .andExpect(content().string(not(containsString("bankAccountNumber"))));
    }

    @Test
    void protectedEndpoints_shouldReturn401WithoutToken() throws Exception {
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/rental-requests/landlord"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/contracts/landlord"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tenantToken_shouldBeForbiddenOnAdminAndLandlordEndpoints() throws Exception {
        User tenant = userRepository.findByEmail("sec.tenant@roommatch.vn")
                .orElseGet(() -> userRepository.save(User.builder()
                        .fullName("Security Tenant")
                        .email("sec.tenant@roommatch.vn")
                        .phoneNumber("0988000111")
                        .password(passwordEncoder.encode("12345678"))
                        .role(UserRole.TENANT)
                        .status(UserStatus.ACTIVE)
                        .ekycStatus(EkycStatus.UNVERIFIED)
                        .build()));

        String token = jwtTokenProvider.generateToken(tenant.getEmail());

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/rental-requests/landlord").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void lockedUserToken_shouldBeRejectedWith401() throws Exception {
        User lockedUser = userRepository.findByEmail("locked.user@roommatch.vn")
                .orElseGet(() -> userRepository.save(User.builder()
                        .fullName("Locked User")
                        .email("locked.user@roommatch.vn")
                        .phoneNumber("0988000222")
                        .password(passwordEncoder.encode("12345678"))
                        .role(UserRole.TENANT)
                        .status(UserStatus.LOCKED)
                        .ekycStatus(EkycStatus.UNVERIFIED)
                        .build()));

        String token = jwtTokenProvider.generateToken(lockedUser.getEmail());

        mockMvc.perform(get("/api/users/profile").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }
}
