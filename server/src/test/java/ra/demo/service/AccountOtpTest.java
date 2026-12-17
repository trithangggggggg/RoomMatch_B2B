package ra.demo.service;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import ra.demo.model.dto.request.*;
import ra.demo.model.entity.User;
import ra.demo.model.enums.*;
import ra.demo.repository.UserRepository;
import ra.demo.repository.ActionChallengeRepository;
import ra.demo.service.common.OtpPrompt;
import ra.demo.service.common.UserService;
import ra.demo.security.JwtTokenProvider;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
class AccountOtpTest {
    @Autowired UserRepository users;
    @Autowired UserService service;
    @Autowired ActionChallengeRepository challenges;
    @Autowired PasswordEncoder passwords;
    @Autowired JwtTokenProvider tokens;
    @MockitoBean JavaMailSender mail;

    private User account(String phone) {
        return users.save(User.builder().phoneNumber(phone).fullName("Test Account")
                .email(phone + "@example.com").role(UserRole.LANDLORD).status(UserStatus.ACTIVE)
                .password(passwords.encode("testpassword")).build());
    }

    private String code(String destination) {
        var captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, atLeastOnce()).send(captor.capture());
        var message = captor.getValue();
        assertEquals(destination, message.getTo()[0]);
        var matcher = java.util.regex.Pattern.compile(": ([0-9]{6})").matcher(message.getText());
        assertTrue(matcher.find());
        return matcher.group(1);
    }

    @Test void resetStoresOnlyDigestCountsAttemptsAndConsumesOnce() {
        User user = account("0910011020");
        var forgot = new ForgotPasswordRequest();
        forgot.setEmail(user.getEmail());
        service.forgotPassword(forgot);
        String correct = code(user.getEmail());
        assertThrows(OtpPrompt.class, () -> service.forgotPassword(forgot));
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
        String key = user.getId() + ":RESET_PASSWORD";
        assertEquals(43, challenges.findById(key).orElseThrow().getDigest().length());
        var reset = new VerifyOtpRequest();
        reset.setEmail(user.getEmail());
        reset.setNewPassword("NewPass@123");
        reset.setOtpCode(correct.equals("000000") ? "000001" : "000000");
        assertThrows(OtpPrompt.class, () -> service.verifyOtp(reset));
        assertEquals(1, challenges.findById(key).orElseThrow().getAttempts());
        reset.setOtpCode(correct);
        service.verifyOtp(reset);
        assertTrue(passwords.matches("NewPass@123", users.findById(user.getId()).orElseThrow().getPassword()));
        reset.setNewPassword("AnotherPass@123");
        assertThrows(OtpPrompt.class, () -> service.verifyOtp(reset));
    }

    @Test void registerOtpCannotBeReusedForPasswordReset() {
        var request = new RegisterRequest();
        request.setEmail("tenant1021@example.com");
        request.setPhoneNumber("0910011021");
        request.setRole("TENANT");
        request.setFullName("Test Account");
        request.setPassword("TestPass@123");
        User pending = service.register(request);
        String registration = code(request.getEmail());
        assertThrows(OtpPrompt.class, () -> service.register(request));
        var verify = new VerifyRegisterOtpRequest();
        verify.setEmail(request.getEmail());
        verify.setOtpCode(registration);
        service.verifyRegisterOtp(verify);
        assertEquals(UserStatus.ACTIVE, users.findById(pending.getId()).orElseThrow().getStatus());
        assertThrows(RuntimeException.class, () -> service.verifyRegisterOtp(verify));
        var reset = new VerifyOtpRequest();
        reset.setEmail(request.getEmail());
        reset.setNewPassword("NewPass@123");
        reset.setOtpCode(registration);
        assertThrows(OtpPrompt.class, () -> service.verifyOtp(reset));
    }

    @Test void failedDeliveryRollsBackAndDoesNotExposeMailContent() {
        User user = account("0910011022");
        var request = new ForgotPasswordRequest();
        request.setEmail(user.getEmail());
        doThrow(new org.springframework.mail.MailAuthenticationException("sensitive details"))
                .when(mail).send(any(SimpleMailMessage.class));
        var error = assertThrows(IllegalStateException.class, () -> service.forgotPassword(request));
        assertFalse(error.getMessage().contains("sensitive details"));
        assertFalse(challenges.existsById(user.getId() + ":RESET_PASSWORD"));
    }

    @Test void loginRequiresOtpBeforeTokensAndTrustIsAccountBound() {
        User user = account("0910011001");
        var login = new LoginRequest();
        login.setEmail(user.getPhoneNumber());
        login.setPassword("testpassword");
        assertThrows(OtpPrompt.class, () -> service.login(login));
        login.setOtpCode(code(user.getEmail()));
        assertNotNull(service.login(login).getToken());
        String cookie = login.getDeviceCookie();
        login.setDeviceCookie(null);
        assertThrows(OtpPrompt.class, () -> service.login(login));
        login.setOtpCode(null);
        login.setDeviceCookie(cookie);
        assertNotNull(service.login(login).getToken());
        login.setEmail(account("0910011002").getEmail());
        assertThrows(OtpPrompt.class, () -> service.login(login));
    }

    @Test void adminAlwaysRequiresOtp() {
        User user = account("0910011007");
        user.setRole(UserRole.ADMIN);
        users.save(user);
        var login = new LoginRequest();
        login.setEmail(user.getEmail());
        login.setPassword("testpassword");
        assertThrows(OtpPrompt.class, () -> service.login(login));
        login.setOtpCode(code(user.getEmail()));
        assertNotNull(service.login(login).getToken());
        assertNull(login.getDeviceCookie());
        login.setOtpCode(null);
        assertThrows(OtpPrompt.class, () -> service.login(login));
    }

    @Test void emailRequiresBothMailboxesAndInvalidatesOldSession() {
        User user = account("0910011003");
        String old = user.getEmail();
        String token = tokens.generateToken(old);
        String target = "changed-otp@example.com";
        assertThrows(OtpPrompt.class, () -> service.changeEmail(old,
                new ChangeEmailRequest(target, "testpassword", "000000", true)));
        verifyNoInteractions(mail);
        assertThrows(OtpPrompt.class, () -> service.changeEmail(old,
                new ChangeEmailRequest(target, "testpassword", null, false)));
        String first = code(old);
        assertThrows(OtpPrompt.class, () -> service.changeEmail(old,
                new ChangeEmailRequest(target, "testpassword", first, false)));
        assertTrue(users.existsByEmail(old));
        service.changeEmail(old, new ChangeEmailRequest(target, "testpassword", code(target), true));
        assertEquals(user.getId(), users.findByEmail(target).orElseThrow().getId());
        assertThrows(io.jsonwebtoken.JwtException.class, () -> tokens.getEmailFromJWT(token));
    }

    @Test void bankProofCannotAuthorizeAnotherAccountOrBypassViaProfile() {
        User user = account("0910011004");
        var req = BankInfoRequest.builder().bankName("mb").bankAccountNumber("123456789")
                .bankAccountName("TEST ACCOUNT").build();
        assertThrows(OtpPrompt.class, () -> service.updateBank(user.getEmail(), req));
        req.setOtpCode(code(user.getEmail()));
        req.setBankAccountNumber("999999999");
        assertThrows(OtpPrompt.class, () -> service.updateBank(user.getEmail(), req));
        var profile = new ProfileUpdateRequest();
        profile.setPhoneNumber(user.getPhoneNumber());
        profile.setFullName(user.getFullName());
        profile.setBankName("mb");
        assertThrows(RuntimeException.class, () -> service.updateProfile(user.getEmail(), profile));
        assertNull(users.findById(user.getId()).orElseThrow().getBankAccountNumber());
        req.setBankAccountNumber("123456789");
        service.updateBank(user.getEmail(), req);
        assertEquals("123456789", users.findById(user.getId()).orElseThrow().getBankAccountNumber());
        assertThrows(OtpPrompt.class, () -> service.updateBank(user.getEmail(), req));
    }

    @Test void passwordProofBindsTargetAndRevokesPriorTrust() {
        User user = account("0910011006");
        var login = new LoginRequest();
        login.setEmail(user.getEmail());
        login.setPassword("testpassword");
        assertThrows(OtpPrompt.class, () -> service.login(login));
        login.setOtpCode(code(user.getEmail()));
        String token = service.login(login).getToken();
        var req = new ChangePasswordRequest();
        req.setCurrentPassword("testpassword");
        req.setNewPassword("newpassword");
        assertThrows(OtpPrompt.class, () -> service.changePassword(user.getEmail(), req));
        req.setOtpCode(code(user.getEmail()));
        req.setNewPassword("anotherpassword");
        assertThrows(OtpPrompt.class, () -> service.changePassword(user.getEmail(), req));
        req.setNewPassword("newpassword");
        service.changePassword(user.getEmail(), req);
        assertThrows(io.jsonwebtoken.JwtException.class, () -> tokens.getEmailFromJWT(token));
        login.setPassword("newpassword");
        login.setOtpCode(null);
        assertThrows(OtpPrompt.class, () -> service.login(login));
    }

    @Test void passwordChangeRateLimitsAndPersistsFailures() {
        User user = account("0910011005");
        var req = new ChangePasswordRequest();
        req.setCurrentPassword("testpassword");
        req.setNewPassword("changed-password");
        for (int i = 0; i < 2; i++) {
            assertThrows(OtpPrompt.class, () -> service.changePassword(user.getEmail(), req));
        }
        verify(mail, times(1)).send(any(SimpleMailMessage.class));
        String correct = code(user.getEmail());
        req.setOtpCode(correct.equals("000000") ? "000001" : "000000");
        for (int i = 0; i < 5; i++) {
            assertThrows(OtpPrompt.class, () -> service.changePassword(user.getEmail(), req));
        }
        assertNull(challenges.findById(user.getId() + ":CHANGE_PASSWORD").orElseThrow().getDigest());
        req.setOtpCode(correct);
        assertThrows(OtpPrompt.class, () -> service.changePassword(user.getEmail(), req));
        assertTrue(passwords.matches("testpassword", users.findByEmail(user.getEmail()).orElseThrow().getPassword()));
    }
}
