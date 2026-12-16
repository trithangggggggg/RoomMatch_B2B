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
 * In-memory sliding window rate limiter for sensitive endpoints:
 * - /api/auth/** : 20 requests / 1 minute / IP
 * - POST /api/public/concierge-requests : 5 requests / 10 minutes / IP
 * - POST media upload endpoints (room images/video, avatar, eKYC, /api/upload/**) : 20 requests / 5 minutes / IP
 */
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private record Rule(String bucket, int maxRequests, long windowMs, String message) {}

    private static final Rule AUTH_RULE = new Rule(
            "auth", 20, 60_000L,
            "Bạn đã gửi quá nhiều yêu cầu xác thực trong thời gian ngắn. Vui lòng thử lại sau 1 phút."
    );
    private static final Rule CONCIERGE_RULE = new Rule(
            "concierge", 5, 600_000L,
            "Bạn đã gửi quá nhiều yêu cầu hỗ trợ. Vui lòng thử lại sau vài phút."
    );
    private static final Rule UPLOAD_RULE = new Rule(
            "upload", 20, 300_000L,
            "Bạn đang tải tệp lên quá nhanh. Vui lòng đợi vài phút rồi thử lại."
    );

    private static final long MAX_WINDOW_MS = 600_000L;
    private static final long EVICTION_INTERVAL_MS = 300_000L; // 5 minutes
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final Map<String, Deque<Long>> requestHistory = new ConcurrentHashMap<>();
    private volatile long lastEvictionTime = System.currentTimeMillis();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        Rule rule = resolveRule(request);
        if (rule != null) {
            String key = rule.bucket() + ":" + getClientIp(request);
            long currentTime = System.currentTimeMillis();

            // Periodic cleanup or cap enforcement to prevent heap exhaustion DoS
            cleanUpOldEntries(currentTime, requestHistory.size() >= MAX_TRACKED_KEYS);

            if (!checkRateLimit(key, rule.maxRequests(), rule.windowMs(), currentTime)) {
                long retryAfterSeconds = Math.max(1L, rule.windowMs() / 1000L);
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType("application/json;charset=UTF-8");
                response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
                response.getWriter().write("{\"success\":false,\"message\":\"" + rule.message() + "\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private Rule resolveRule(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (path == null) {
            return null;
        }
        if (path.startsWith("/api/auth/")) {
            return AUTH_RULE;
        }
        String method = request.getMethod();
        if ("POST".equalsIgnoreCase(method)) {
            if ("/api/public/concierge-requests".equals(path)) {
                return CONCIERGE_RULE;
            }
            if (path.startsWith("/api/upload/")
                    || path.equals("/api/users/avatar")
                    || path.equals("/api/users/ekyc")
                    || (path.startsWith("/api/rooms/") && path.endsWith("/images"))) {
                return UPLOAD_RULE;
            }
        }
        return null;
    }

    private boolean checkRateLimit(String key, int maxRequests, long windowMs, long currentTime) {
        Deque<Long> timestamps = requestHistory.computeIfAbsent(key, k -> new ArrayDeque<>());

        synchronized (timestamps) {
            long cutoff = currentTime - windowMs;
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                timestamps.pollFirst();
            }

            if (timestamps.size() >= maxRequests) {
                return false;
            }

            timestamps.addLast(currentTime);
            return true;
        }
    }

    private void cleanUpOldEntries(long currentTime, boolean force) {
        if (force || currentTime - lastEvictionTime > EVICTION_INTERVAL_MS) {
            long cutoff = currentTime - MAX_WINDOW_MS;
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
