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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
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
    void webhookRejectsMissingOrWrongKey() throws Exception {
        mockMvc.perform(post("/api/webhooks/sepay")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/webhooks/sepay").header("Authorization","Apikey wrong"))
                .andExpect(status().isUnauthorized());
    }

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

        for (String action : java.util.List.of("invoices/1/confirm-platform-payment","invoices/1/disburse-landlord","rental-requests/1/refund-deposit"))
            mockMvc.perform(put("/api/admin/" + action).header("Authorization","Bearer " + token)).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/homepage-config").header("Authorization", "Bearer " + token)
                .contentType("application/json").content("{}")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/concierge-requests").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/rental-requests/landlord").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void homepageAndConciergeWorkflow() throws Exception {
        String base = "/api/admin/concierge-requests";
        mockMvc.perform(get(base)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/public/homepage-config")).andExpect(status().isOk());
        mockMvc.perform(get("/api/rooms/featured")).andExpect(status().isOk());
        mockMvc.perform(post("/api/public/concierge-requests").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/public/concierge-requests").contentType("application/json").content("""
                {"type":"VERIFY_ROOM","contactInfo":"test-contact","locationOrLink":"Hanoi"}
                """)).andExpect(status().isCreated());
        var admin = userRepository.save(User.builder().fullName("CMS").email("cms@example.org")
                .phoneNumber("0990001234").password("unused").role(UserRole.ADMIN).status(UserStatus.ACTIVE).build());
        String auth = "Bearer " + jwtTokenProvider.generateToken(admin.getEmail());
        mockMvc.perform(put("/api/admin/homepage-config").header("Authorization", auth)
                .contentType("application/json").content("""
                {"featuredRoomIds":[999999],"hero":{"title":"Demo"}}
                """)).andExpect(status().isOk());
        mockMvc.perform(get("/api/public/homepage-config")).andExpect(jsonPath("$.hero.title").value("Demo"));
        var response = mockMvc.perform(get(base + "?type=VERIFY_ROOM&status=NEW&search=CONTACT")
                .header("Authorization", auth)).andExpect(jsonPath("$.totalElements").value(1))
                .andReturn().getResponse().getContentAsString();
        long id = new tools.jackson.databind.ObjectMapper().readTree(response).at("/content/0/id").asLong();
        mockMvc.perform(put(base + "/" + id).header("Authorization", auth).contentType("application/json").content("""
                {"status":"COMPLETED","adminNote":"done"}
                """)).andExpect(jsonPath("$.adminNote").value("done"));
        mockMvc.perform(delete(base + "/" + id).header("Authorization", auth)).andExpect(status().isNoContent());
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
