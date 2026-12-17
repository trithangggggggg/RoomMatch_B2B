package ra.demo.security;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import ra.demo.model.entity.User;
import ra.demo.model.enums.*;

import static org.junit.jupiter.api.Assertions.*;

class LocalDemoAccountsTest {
    private final MockHttpServletRequest request = new MockHttpServletRequest();
    private final MockEnvironment env = new MockEnvironment().withProperty("TROZI_LOCAL_DEMO_ACCOUNTS",
            "1:ADMIN:admin@example.test,2:LANDLORD:owner@example.test,3:LANDLORD:owner2@example.test," +
            "4:TENANT:tenant@example.test,5:TENANT:tenant2@example.test");

    private User sample(long id, UserRole role, String email) {
        return User.builder().id(id).email(email).role(role).status(UserStatus.ACTIVE).provider(AuthProvider.LOCAL).build();
    }

    @BeforeEach void setup() {
        env.setActiveProfiles("local-demo");
        request.setLocalAddr("127.0.0.1");
        request.setRemoteAddr("::1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @AfterEach void cleanup() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test void requiresExactAccountInsteadOfRoleOrIdentifierAlone() {
        var policy = new LocalDemoAccounts(env);
        assertTrue(policy.matches(sample(1, UserRole.ADMIN, "admin@example.test")));
        assertTrue(policy.matches(sample(2, UserRole.LANDLORD, "owner@example.test")));
        assertTrue(policy.matches(sample(3, UserRole.LANDLORD, "owner2@example.test")));
        assertTrue(policy.matches(sample(5, UserRole.TENANT, "tenant2@example.test")));
        assertTrue(policy.matches(sample(4, UserRole.TENANT, "tenant@example.test")));
        assertFalse(policy.matches(sample(11, UserRole.ADMIN, "admin@example.test")));
        assertFalse(policy.matches(sample(1, UserRole.ADMIN, "new@example.test")));
        assertFalse(policy.matches(sample(4, UserRole.ADMIN, "tenant@example.test")));
        var account = sample(4, UserRole.TENANT, "tenant@example.test");
        account.setStatus(UserStatus.LOCKED);
        assertFalse(policy.matches(account));
        account.setStatus(UserStatus.ACTIVE);
        account.setProvider(AuthProvider.GOOGLE);
        assertFalse(policy.matches(account));
    }

    @Test void disabledOutsideDirectLocalRequests() {
        var account = sample(1, UserRole.ADMIN, "admin@example.test");
        var policy = new LocalDemoAccounts(env);
        request.setRemoteAddr("192.0.2.10");
        assertFalse(policy.matches(account));
        request.setRemoteAddr("127.0.0.1");
        request.addHeader("X-Forwarded-For", "127.0.0.1");
        assertFalse(policy.matches(account));
        RequestContextHolder.resetRequestAttributes();
        assertFalse(policy.matches(account));
    }

    @Test void deployedListOnlyExemptsExactPasswordLoginsBehindProxy() {
        env.setActiveProfiles("production");
        request.setRemoteAddr("192.0.2.10");
        request.addHeader("X-Forwarded-For", "192.0.2.11");
        var admin = sample(1, UserRole.ADMIN, "admin@example.test");
        assertFalse(new LocalDemoAccounts(env).matchesLogin(admin));
        env.setProperty("TROZI_DEMO_LOGIN_ACCOUNTS", env.getRequiredProperty("TROZI_LOCAL_DEMO_ACCOUNTS"));
        var policy = new LocalDemoAccounts(env);
        for (User user : java.util.List.of(admin, sample(2, UserRole.LANDLORD, "owner@example.test"),
                sample(3, UserRole.LANDLORD, "owner2@example.test"), sample(4, UserRole.TENANT, "tenant@example.test"),
                sample(5, UserRole.TENANT, "tenant2@example.test"))) {
            assertTrue(policy.matchesLogin(user));
            assertFalse(policy.matches(user));
        }
        assertFalse(policy.matchesLogin(sample(6, UserRole.ADMIN, "admin@example.test")));
        assertFalse(policy.matchesLogin(sample(1, UserRole.ADMIN, "other@example.test")));
        assertFalse(policy.matchesLogin(sample(1, UserRole.TENANT, "admin@example.test")));
        admin.setStatus(UserStatus.LOCKED);
        assertFalse(policy.matchesLogin(admin));
        admin.setStatus(UserStatus.ACTIVE);
        admin.setProvider(AuthProvider.GOOGLE);
        assertFalse(policy.matchesLogin(admin));
    }

    @Test void disabledByDefaultAndInProduction() {
        var account = sample(1, UserRole.ADMIN, "admin@example.test");
        env.setActiveProfiles("local-demo", "prod");
        assertFalse(new LocalDemoAccounts(env).matches(account));
        env.setActiveProfiles("default");
        assertFalse(new LocalDemoAccounts(env).matches(account));
        env.setActiveProfiles("local-demo");
        env.setProperty("TROZI_LOCAL_DEMO_ACCOUNTS", "");
        assertFalse(new LocalDemoAccounts(env).matches(account));
    }
}
