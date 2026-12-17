package ra.demo.security;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import ra.demo.model.entity.User;
import ra.demo.model.enums.AuthProvider;
import ra.demo.model.enums.UserStatus;

import java.util.Set;

@Component
public class LocalDemoAccounts {
    private static final Set<String> LOOPBACK = Set.of("127.0.0.1", "::1", "0:0:0:0:0:0:0:1");
    private final Set<String> accounts;
    private final Set<String> loginAccounts;

    public LocalDemoAccounts(Environment env) {
        String logins = env.getProperty("TROZI_DEMO_LOGIN_ACCOUNTS", "").trim();
        loginAccounts = logins.isBlank() ? Set.of() : Set.copyOf(java.util.Arrays.asList(logins.split(",")));
        // This allowlist belongs only in the developer's ignored server/.env.
        String list = env.getProperty("TROZI_LOCAL_DEMO_ACCOUNTS", "");
        accounts = env.matchesProfiles("local-demo & !prod & !production") && !list.isBlank()
                ? Set.copyOf(java.util.Arrays.asList(list.split(","))) : Set.of();
    }

    private static boolean listed(Set<String> list, User user) {
        return user.getProvider() == AuthProvider.LOCAL && user.getStatus() == UserStatus.ACTIVE
                && list.contains(user.getId() + ":" + user.getRole() + ":" + user.getEmail());
    }

    // Deployment exceptions apply only after password authentication, never to account changes.
    public boolean matchesLogin(User user) {
        return listed(loginAccounts, user) || matches(user);
    }

    public boolean matches(User user) {
        if (!listed(accounts, user)) return false;
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs)) return false;
        var request = attrs.getRequest();
        return LOOPBACK.contains(request.getRemoteAddr()) && LOOPBACK.contains(request.getLocalAddr())
                && request.getHeader("Forwarded") == null && request.getHeader("X-Forwarded-For") == null
                && request.getHeader("X-Real-IP") == null && request.getHeader("X-Forwarded-Host") == null;
    }
}
