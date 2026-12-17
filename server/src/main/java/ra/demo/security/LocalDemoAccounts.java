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

    public LocalDemoAccounts(Environment env) {
        // This allowlist belongs only in the developer's ignored server/.env.
        String list = env.getProperty("TROZI_LOCAL_DEMO_ACCOUNTS", "");
        accounts = env.matchesProfiles("local-demo & !prod & !production") && !list.isBlank()
                ? Set.copyOf(java.util.Arrays.asList(list.split(","))) : Set.of();
    }

    public boolean matches(User user) {
        if (accounts.isEmpty() || user.getProvider() != AuthProvider.LOCAL || user.getStatus() != UserStatus.ACTIVE
                || !accounts.contains(user.getId() + ":" + user.getRole() + ":" + user.getEmail())) return false;
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs)) return false;
        var request = attrs.getRequest();
        return LOOPBACK.contains(request.getRemoteAddr()) && LOOPBACK.contains(request.getLocalAddr())
                && request.getHeader("Forwarded") == null && request.getHeader("X-Forwarded-For") == null
                && request.getHeader("X-Real-IP") == null && request.getHeader("X-Forwarded-Host") == null;
    }
}
