package ra.demo.util;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.User;
import ra.demo.security.CustomUserDetails;

public class SecurityUtils {

    public static User currentUserOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof CustomUserDetails principal
                ? principal.getUser() : null;
    }

    public static CustomUserDetails getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new CustomException("Vui lòng đăng nhập để thực hiện chức năng này", 401);
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof CustomUserDetails) {
            return (CustomUserDetails) principal;
        }

        throw new CustomException("Không thể xác thực thông tin người dùng", 401);
    }
}
