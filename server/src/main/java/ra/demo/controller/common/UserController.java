package ra.demo.controller.common;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.request.ChangePasswordRequest;
import ra.demo.model.dto.request.ProfileUpdateRequest;
import ra.demo.model.entity.User;
import ra.demo.service.common.UserService;
import ra.demo.util.FileValidationUtils;

import java.security.Principal;

@RestController
@RequestMapping("/api/users")
public class UserController {

    @Autowired
    private UserService userService;

    @GetMapping("/profile")
    public ResponseEntity<?> getProfile(Principal principal) {
        try {
            User user = userService.getProfile(principal.getName());
            // Clear password hash before returning
            user.setPassword(null);
            return ResponseEntity.ok(user);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(Principal principal, @Valid @RequestBody ProfileUpdateRequest request) {
        return ResponseEntity.ok(userService.updateProfile(principal.getName(), request));
    }

    @PostMapping("/avatar")
    public ResponseEntity<?> uploadAvatar(Principal principal, @RequestParam("avatar") MultipartFile file) {
        try {
            FileValidationUtils.validateImageFile(file);
            User updatedUser = userService.updateAvatar(principal.getName(), file);
            updatedUser.setPassword(null);
            return ResponseEntity.ok(updatedUser);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/upgrade-role")
    public ResponseEntity<?> upgradeRole(Principal principal) {
        try {
            User updatedUser = userService.upgradeRoleToLandlord(principal.getName());
            updatedUser.setPassword(null);
            return ResponseEntity.ok(updatedUser);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/downgrade-role")
    public ResponseEntity<?> downgradeRole(Principal principal) {
        try {
            User updatedUser = userService.downgradeRoleToTenant(principal.getName());
            updatedUser.setPassword(null);
            return ResponseEntity.ok(updatedUser);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/change-email")
    public ResponseEntity<?> changeEmail(Principal principal, @Valid @RequestBody ra.demo.model.dto.request.ChangeEmailRequest request) {
        try {
            userService.changeEmail(principal.getName(), request);
            return ResponseEntity.ok(new ApiResponse(true, "Đổi email thành công. Vui lòng đăng nhập lại."));
        } catch (ra.demo.service.common.OtpPrompt prompt) {
            return prompt.response();
        } catch (IllegalArgumentException | IllegalStateException ex) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, ex.getMessage()));
        }
    }

    @PutMapping("/change-password")
    public ResponseEntity<?> changePassword(Principal principal, @Valid @RequestBody ChangePasswordRequest request) {
        try {
            userService.changePassword(principal.getName(), request);
            return ResponseEntity.ok(new ApiResponse(true, "Đổi mật khẩu thành công. Vui lòng đăng nhập lại."));
        } catch (ra.demo.service.common.OtpPrompt prompt) {
            return prompt.response();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/profile/bank")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<?> updateBankInfo(Principal principal, @Valid @RequestBody ra.demo.model.dto.request.BankInfoRequest request) {
        try {
            return ResponseEntity.ok(userService.updateBank(principal.getName(), request));
        } catch (ra.demo.service.common.OtpPrompt prompt) {
            return prompt.response();
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PostMapping("/ekyc/submit")
    public ResponseEntity<?> submitEkyc(
            Principal principal,
            @RequestParam(value = "idCardNumber", required = false) String cardNumber,
            @RequestParam("idCardFront") MultipartFile front,
            @RequestParam("idCardBack") MultipartFile back) {
        FileValidationUtils.validateImageFile(front);
        FileValidationUtils.validateImageFile(back);
        userService.submitEkyc(principal.getName(), front, back, cardNumber);
        return ResponseEntity.ok(new ApiResponse(true, "Đã gửi yêu cầu xác minh danh tính. Vui lòng chờ phê duyệt."));
    }

    @GetMapping("/search-tenant")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<?> searchTenant(@RequestParam("identifier") String identifier) {
        try {
            ra.demo.model.dto.response.TenantSearchResponse response = userService.searchTenant(identifier);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
