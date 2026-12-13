package ra.demo.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory sliding window rate limiter for public authentication endpoints.
 * Protects against brute-force attacks and credential stuffing.
 */
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final int MAX_REQUESTS_PER_WINDOW = 20;
    private static final long WINDOW_DURATION_MS = 60_000L; // 1 minute
    private static final long EVICTION_INTERVAL_MS = 300_000L; // 5 minutes
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final Map<String, Deque<Long>> requestHistory = new ConcurrentHashMap<>();
    private volatile long lastEvictionTime = System.currentTimeMillis();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String path = request.getRequestURI();

        // Only rate limit sensitive authentication and password recovery endpoints
        if (path != null && path.startsWith("/api/auth/")) {
            String clientIp = getClientIp(request);
            long currentTime = System.currentTimeMillis();

            // Periodic cleanup or cap enforcement to prevent heap exhaustion DoS
            cleanUpOldEntries(currentTime, requestHistory.size() >= MAX_TRACKED_KEYS);

            boolean allowed = checkRateLimit(clientIp, currentTime);

            if (!allowed) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json;charset=UTF-8");
                response.setHeader("Retry-After", "60");
                response.getWriter().write("{\"success\":false,\"message\":\"Bạn đã gửi quá nhiều yêu cầu xác thực trong thời gian ngắn. Vui lòng thử lại sau 1 phút.\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean checkRateLimit(String clientIp, long currentTime) {
        Deque<Long> timestamps = requestHistory.computeIfAbsent(clientIp, k -> new ArrayDeque<>());

        synchronized (timestamps) {
            long cutoff = currentTime - WINDOW_DURATION_MS;
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                timestamps.pollFirst();
            }

            if (timestamps.size() >= MAX_REQUESTS_PER_WINDOW) {
                return false;
            }

            timestamps.addLast(currentTime);
            return true;
        }
    }

    private void cleanUpOldEntries(long currentTime, boolean force) {
        if (force || currentTime - lastEvictionTime > EVICTION_INTERVAL_MS) {
            long cutoff = currentTime - WINDOW_DURATION_MS;
            requestHistory.entrySet().removeIf(entry -> {
                Deque<Long> dq = entry.getValue();
                synchronized (dq) {
                    while (!dq.isEmpty() && dq.peekFirst() <= cutoff) {
                        dq.pollFirst();
                    }
                    return dq.isEmpty();
                }
            });
            lastEvictionTime = currentTime;
        }
    }

    private String getClientIp(HttpServletRequest request) {
        // Rely on servlet remoteAddr (configured via server.forward-headers-strategy behind trusted proxies)
        // Never trust raw client-supplied X-Forwarded-For headers.
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
