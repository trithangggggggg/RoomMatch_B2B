package ra.demo.service.common;

import ra.demo.model.dto.request.*;
import ra.demo.model.dto.response.*;
import ra.demo.model.entity.User;

public interface UserService {
    User register(RegisterRequest request);
    JwtResponse login(LoginRequest request);
    TokenRefreshResponse refreshToken(TokenRefreshRequest request);
    void logout(String refreshToken);
    void forgotPassword(ForgotPasswordRequest request);
    void verifyOtp(VerifyOtpRequest request);
    String verifyRegisterOtp(VerifyRegisterOtpRequest request);
    User getProfile(String email);
    User updateProfile(String email, ProfileUpdateRequest request);
    User updateAvatar(String email, org.springframework.web.multipart.MultipartFile avatar);
    void changeEmail(String email, ChangeEmailRequest request);
    void changePassword(String email, ChangePasswordRequest request);
    User upgradeRoleToLandlord(String email);
    User downgradeRoleToTenant(String email);
    void submitEkyc(String email, org.springframework.web.multipart.MultipartFile front, org.springframework.web.multipart.MultipartFile back, String cardNumber);
    org.springframework.data.domain.Page<User> getPendingEkyc(org.springframework.data.domain.Pageable pageable);
    void reviewEkyc(String adminEmail, Long userId, String action);
    User adminCreateUser(RegisterRequest request);
    User adminUpdateUser(Long id, AdminUpdateUserRequest request);
    TenantSearchResponse searchTenant(String identifier);
    User updateBank(String email, BankInfoRequest request);
}

