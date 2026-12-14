package ra.demo.service.impl.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.*;
import ra.demo.model.dto.response.*;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.OTPVerificationRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.util.SecurityUtils;
import ra.demo.security.CustomUserDetails;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.common.EmailService;
import ra.demo.service.RefreshTokenService;
import ra.demo.service.common.UploadService;
import ra.demo.service.common.UserService;
import ra.demo.service.common.UploadService;
import ra.demo.service.common.NotificationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.multipart.MultipartFile;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class UserServiceImpl implements UserService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(UserServiceImpl.class);
    private static final SecureRandom secureRandom = new SecureRandom();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OTPVerificationRepository otpVerificationRepository;

    @Autowired
    private RefreshTokenService refreshTokenService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AuthenticationManager authenticationManager;

    @Autowired
    private JwtTokenProvider tokenProvider;

    @Autowired
    private EmailService emailService;

    @Autowired
    private UploadService uploadService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ContractRepository contractRepository;

    @Override
    @Transactional
    public User register(RegisterRequest request) {
        validateEmailDomain(request.getEmail());
        User user = null;
        if (userRepository.existsByEmail(request.getEmail())) {
            user = userRepository.findByEmail(request.getEmail()).get();
            if (user.getStatus() != UserStatus.PENDING) {
                throw new RuntimeException("Email đã được sử dụng.");
            }
        }
        if (userRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            User userByPhone = userRepository.findByPhoneNumber(request.getPhoneNumber()).get();
            if (userByPhone.getStatus() != UserStatus.PENDING) {
                throw new RuntimeException("Số điện thoại đã được sử dụng.");
            }
            if (user == null) {
                user = userByPhone;
            }
        }

        UserRole role;
        try {
            role = UserRole.valueOf(request.getRole().toUpperCase());
            if (role == UserRole.ADMIN) {
                throw new RuntimeException("Không được phép đăng ký tài khoản Admin.");
            }
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Vai trò không hợp lệ.");
        }

        if (user == null) {
            user = User.builder()
                    .fullName(request.getFullName())
                    .email(request.getEmail())
                    .phoneNumber(request.getPhoneNumber())
                    .password(passwordEncoder.encode(request.getPassword()))
                    .role(role)
                    .status(UserStatus.PENDING)
                    .build();
        } else {
            user.setFullName(request.getFullName());
            user.setEmail(request.getEmail());
            user.setPhoneNumber(request.getPhoneNumber());
            user.setPassword(passwordEncoder.encode(request.getPassword()));
            user.setRole(role);
            user.setStatus(UserStatus.PENDING);
        }

        userRepository.save(user);

        // Generate 6 digit OTP with SecureRandom
        String otpCode = String.format("%06d", secureRandom.nextInt(1000000));

        // Delete existing REGISTER OTP for this email
        otpVerificationRepository.deleteByEmailAndPurpose(request.getEmail(), OtpPurpose.REGISTER);

        OTPVerification otpVerification = OTPVerification.builder()
                .email(request.getEmail())
                .otpCode(otpCode)
                .purpose(OtpPurpose.REGISTER)
                .expiredAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .build();

        otpVerificationRepository.save(otpVerification);

        // Send Email
        try {
            emailService.sendRegisterOtpEmail(request.getEmail(), otpCode);
        } catch (Exception e) {
            log.warn("OTP email delivery failed");
            throw new IllegalStateException("Không gửi được email xác thực. Vui lòng thử lại sau.");
        }

        log.info("Register OTP dispatched for email: {}", request.getEmail());

        return user;
    }

    @Override
    @Transactional
    public JwtResponse login(LoginRequest request) {
        // Find user by email or phone (SRS mentions email/phone)
        User user = userRepository.findByEmail(request.getEmail())
                .orElseGet(() -> userRepository.findByPhoneNumber(request.getEmail())
                        .orElseThrow(() -> new RuntimeException("Email/SĐT hoặc mật khẩu không chính xác.")));

        if (user.getStatus() == UserStatus.PENDING) {
            throw new RuntimeException("Tài khoản chưa được xác thực OTP. Vui lòng kiểm tra mã OTP để hoàn tất đăng ký.");
        }

        if (user.getStatus() == UserStatus.LOCKED) {
            throw new RuntimeException("Tài khoản đã bị khoá. Vui lòng liên hệ quản trị viên.");
        }

        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(user.getEmail(), request.getPassword())
            );

            SecurityContextHolder.getContext().setAuthentication(authentication);
            String jwt = tokenProvider.generateToken(authentication);

            RefreshToken refreshToken = refreshTokenService.createRefreshToken(user.getId());

            return JwtResponse.builder()
                    .token(jwt)
                    .refreshToken(refreshToken.getToken())
                    .id(user.getId())
                    .fullName(user.getFullName())
                    .email(user.getEmail())
                    .phoneNumber(user.getPhoneNumber())
                    .role(user.getRole().name())
                    .ekycStatus(user.getEkycStatus())
                    .avatar(user.getAvatar())
                    .build();
        } catch (Exception e) {
            throw new RuntimeException("Email/SĐT hoặc mật khẩu không chính xác.");
        }
    }

    @Override
    @Transactional(noRollbackFor = {RuntimeException.class})
    public TokenRefreshResponse refreshToken(TokenRefreshRequest request) {
        String requestRefreshToken = request.getRefreshToken();

        return refreshTokenService.findByToken(requestRefreshToken)
                .map(refreshTokenService::verifyExpiration)
                .map(RefreshToken::getUser)
                .map(user -> {
                    if (user.getStatus() != UserStatus.ACTIVE) {
                        refreshTokenService.deleteByUserId(user.getId());
                        throw new RuntimeException("Tài khoản đã bị khóa hoặc không hoạt động.");
                    }
                    String token = tokenProvider.generateToken(user.getEmail());
                    return new TokenRefreshResponse(token, requestRefreshToken);
                })
                .orElseThrow(() -> new RuntimeException("Refresh token is not in database!"));
    }

    @Override
    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            refreshTokenService.deleteByToken(refreshToken);
            log.info("Refresh token invalidated via logout.");
        }
    }

    @Override
    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Email không tồn tại trong hệ thống."));

        if (user.getStatus() == UserStatus.LOCKED) {
            throw new RuntimeException("Tài khoản đã bị khoá.");
        }

        // Generate 6 digit OTP with SecureRandom
        String otpCode = String.format("%06d", secureRandom.nextInt(1000000));

        // Delete existing RESET_PASSWORD OTP for this email
        otpVerificationRepository.deleteByEmailAndPurpose(request.getEmail(), OtpPurpose.RESET_PASSWORD);

        OTPVerification otpVerification = OTPVerification.builder()
                .email(request.getEmail())
                .otpCode(otpCode)
                .purpose(OtpPurpose.RESET_PASSWORD)
                .expiredAt(LocalDateTime.now().plusMinutes(5)) // 5 minutes expiry
                .attempts(0)
                .build();

        otpVerificationRepository.save(otpVerification);

        // Send real email via JavaMailSender
        try {
            emailService.sendOtpEmail(request.getEmail(), otpCode);
        } catch (Exception e) {
            log.warn("OTP email delivery failed");
            throw new IllegalStateException("Không gửi được email xác thực. Vui lòng thử lại sau.");
        }

        log.info("Forgot Password OTP dispatched for email: {}", request.getEmail());
    }

    @Override
    @Transactional(noRollbackFor = {RuntimeException.class})
    public void verifyOtp(VerifyOtpRequest request) {
        OTPVerification otpVerification = otpVerificationRepository
                .findByEmailAndPurpose(request.getEmail(), OtpPurpose.RESET_PASSWORD)
                .orElseThrow(() -> new RuntimeException("Mã xác thực không đúng hoặc đã hết hạn."));

        if (otpVerification.getExpiredAt().isBefore(LocalDateTime.now())) {
            otpVerificationRepository.delete(otpVerification);
            throw new RuntimeException("Mã xác thực đã hết hạn. Vui lòng yêu cầu mã mới.");
        }

        if (otpVerification.getAttempts() != null && otpVerification.getAttempts() >= 5) {
            otpVerificationRepository.delete(otpVerification);
            throw new RuntimeException("Bạn đã nhập sai mã xác thực quá 5 lần. Vui lòng yêu cầu mã mới.");
        }

        if (!otpVerification.getOtpCode().equals(request.getOtpCode())) {
            int currentAttempts = (otpVerification.getAttempts() == null ? 0 : otpVerification.getAttempts()) + 1;
            otpVerification.setAttempts(currentAttempts);
            if (currentAttempts >= 5) {
                otpVerificationRepository.delete(otpVerification);
                throw new RuntimeException("Bạn đã nhập sai mã xác thực quá 5 lần. Vui lòng yêu cầu mã mới.");
            }
            otpVerificationRepository.save(otpVerification);
            throw new RuntimeException("Mã xác thực không đúng. Bạn còn " + (5 - currentAttempts) + " lần thử.");
        }

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Email không tồn tại trong hệ thống."));

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new RuntimeException("Tài khoản đã bị khóa hoặc chưa được kích hoạt.");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new RuntimeException("Mật khẩu mới không được trùng với mật khẩu cũ.");
        }

        // Set new password
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        // Clean up OTP
        otpVerificationRepository.delete(otpVerification);

        // Delete refresh tokens as password changed
        refreshTokenService.deleteByUserId(user.getId());
    }

    @Override
    @Transactional(noRollbackFor = {RuntimeException.class})
    public void verifyRegisterOtp(VerifyRegisterOtpRequest request) {
        OTPVerification otpVerification = otpVerificationRepository
                .findByEmailAndPurpose(request.getEmail(), OtpPurpose.REGISTER)
                .orElseThrow(() -> new RuntimeException("Mã OTP không hợp lệ hoặc đã hết hạn."));

        if (otpVerification.getExpiredAt().isBefore(LocalDateTime.now())) {
            otpVerificationRepository.delete(otpVerification);
            throw new RuntimeException("Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        }

        if (otpVerification.getAttempts() != null && otpVerification.getAttempts() >= 5) {
            otpVerificationRepository.delete(otpVerification);
            throw new RuntimeException("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng đăng ký lại.");
        }

        if (!otpVerification.getOtpCode().equals(request.getOtpCode())) {
            int currentAttempts = (otpVerification.getAttempts() == null ? 0 : otpVerification.getAttempts()) + 1;
            otpVerification.setAttempts(currentAttempts);
            if (currentAttempts >= 5) {
                otpVerificationRepository.delete(otpVerification);
                throw new RuntimeException("Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng đăng ký lại.");
            }
            otpVerificationRepository.save(otpVerification);
            throw new RuntimeException("Mã OTP không chính xác. Bạn còn " + (5 - currentAttempts) + " lần thử.");
        }

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản."));

        if (user.getStatus() == UserStatus.ACTIVE) {
            throw new RuntimeException("Tài khoản đã được xác thực trước đó.");
        }

        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);

        otpVerificationRepository.delete(otpVerification);
    }

    @Override
    public User getProfile(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    @Override
    @Transactional
    public User updateProfile(String email, ProfileUpdateRequest request) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (request.getPhoneNumber() != null &&
                !java.util.Objects.equals(user.getPhoneNumber(), request.getPhoneNumber()) &&
                userRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new RuntimeException("Số điện thoại đã được sử dụng.");
        }

        if (request.getFullName() != null && !request.getFullName().trim().isEmpty()) {
            user.setFullName(request.getFullName().trim());
        }

        boolean isEkycVerified = user.getEkycStatus() == EkycStatus.VERIFIED;
        if (!isEkycVerified) {
            if (request.getDob() != null) {
                user.setDob(request.getDob());
            }
            if (request.getHktt() != null) {
                user.setHktt(request.getHktt());
            }
            if (request.getIdCardNumber() != null) {
                user.setIdCardNumber(request.getIdCardNumber());
            }
            if (request.getIdCardDate() != null) {
                user.setIdCardDate(request.getIdCardDate());
            }
            if (request.getIdCardPlace() != null) {
                user.setIdCardPlace(request.getIdCardPlace());
            }
        }
        user.setPhoneNumber(request.getPhoneNumber());
        if (request.getAvatar() != null) {
            user.setAvatar(request.getAvatar());
        }
        if (request.getBankName() != null) {
            user.setBankName(request.getBankName());
        }
        if (request.getBankAccountNumber() != null) {
            user.setBankAccountNumber(request.getBankAccountNumber());
        }
        if (request.getBankAccountName() != null) {
            user.setBankAccountName(request.getBankAccountName());
        }

        return userRepository.save(user);
    }

    @Override
    @Transactional
    public User updateAvatar(String email, org.springframework.web.multipart.MultipartFile avatar) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        try {
            String avatarUrl = uploadService.uploadImage(avatar);
            user.setAvatar(avatarUrl);
            return userRepository.save(user);
        } catch (Exception e) {
            throw new RuntimeException("Lỗi tải lên ảnh đại diện: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new RuntimeException("Mật khẩu hiện tại không chính xác.");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new RuntimeException("Mật khẩu mới không được trùng với mật khẩu cũ.");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        // Revoke refresh token since password changed
        refreshTokenService.deleteByUserId(user.getId());
    }

    @Override
    @Transactional
    public User upgradeRoleToLandlord(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.getRole() == UserRole.LANDLORD) {
            throw new RuntimeException("Bạn đã là Chủ trọ rồi.");
        }
        
        if (user.getRole() == UserRole.ADMIN) {
            throw new RuntimeException("Admin không thể chuyển thành Chủ trọ.");
        }

        user.setRole(UserRole.LANDLORD);
        return userRepository.save(user);
    }

    @Override
    @Transactional
    public User downgradeRoleToTenant(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.getRole() == UserRole.ADMIN) {
            throw new RuntimeException("Quản trị viên không thể tự hạ quyền thành Người thuê trọ.");
        }

        if (user.getRole() == UserRole.TENANT) {
            throw new RuntimeException("Bạn đã là người thuê trọ rồi.");
        }

        boolean hasActiveRooms = roomRepository.findAllByLandlord(user).stream()
                .anyMatch(r -> r.getStatus() != RoomStatus.INACTIVE);
        if (hasActiveRooms) {
            throw new RuntimeException("Không thể chuyển sang Người thuê khi bạn vẫn còn phòng trọ đang hoạt động.");
        }

        if (contractRepository.existsByLandlordIdAndStatus(user.getId(), ContractStatus.ACTIVE)) {
            throw new RuntimeException("Không thể chuyển sang Người thuê khi bạn vẫn còn hợp đồng đang hiệu lực.");
        }

        user.setRole(UserRole.TENANT);
        return userRepository.save(user);
    }

    @Override
    @Transactional
    public void submitEkyc(String email, MultipartFile front, MultipartFile back) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.getEkycStatus() == EkycStatus.PENDING || user.getEkycStatus() == EkycStatus.VERIFIED) {
            throw new RuntimeException("Tài khoản của bạn đang được duyệt hoặc đã xác minh.");
        }

        try {
            String frontUrl = uploadService.uploadImage(front);
            String backUrl = uploadService.uploadImage(back);
            
            user.setIdCardFront(frontUrl);
            user.setIdCardBack(backUrl);
            user.setEkycStatus(EkycStatus.PENDING);
            userRepository.save(user);

            // Gửi thông báo cho Admin khi có hồ sơ eKYC mới
            try {
                java.util.List<User> admins = userRepository.findByRole(UserRole.ADMIN);
                for (User admin : admins) {
                    notificationService.sendNotification(
                        admin,
                        "Yêu cầu duyệt eKYC mới",
                        "Người dùng " + user.getFullName() + " (" + user.getEmail() + ") vừa gửi hồ sơ xác minh eKYC. Vui lòng kiểm tra và xét duyệt.",
                        "/admin/ekyc"
                    );
                }
            } catch (Exception ignored) {}
        } catch (Exception e) {
            throw new RuntimeException("Lỗi khi tải ảnh lên hệ thống: " + e.getMessage());
        }
    }

    @Override
    public Page<User> getPendingEkyc(Pageable pageable) {
        return userRepository.findByEkycStatus(EkycStatus.PENDING, pageable);
    }

    @Override
    @Transactional
    public void reviewEkyc(String adminEmail, Long userId, String action) {
        User admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new RuntimeException("Admin not found"));
                
        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không có quyền thực hiện hành động này.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (user.getEkycStatus() != EkycStatus.PENDING) {
            throw new RuntimeException("Tài khoản này không ở trạng thái chờ duyệt.");
        }

        EkycStatus status;
        try {
            status = EkycStatus.valueOf(action.toUpperCase());
            if (status != EkycStatus.VERIFIED && status != EkycStatus.REJECTED) {
                throw new IllegalArgumentException();
            }
        } catch (Exception e) {
            throw new RuntimeException("Hành động không hợp lệ. Chỉ chấp nhận VERIFIED hoặc REJECTED.");
        }

        user.setEkycStatus(status);
        userRepository.save(user);

        String title = status == EkycStatus.VERIFIED ? "eKYC Đã được duyệt" : "eKYC Bị từ chối";
        String content = status == EkycStatus.VERIFIED ? 
            "Yêu cầu xác minh danh tính của bạn đã được phê duyệt. Bạn đã có tích xanh." :
            "Yêu cầu xác minh danh tính của bạn đã bị từ chối. Vui lòng gửi lại thông tin chính xác.";
        
        String redirectUrl = user.getRole() == UserRole.LANDLORD ? "/landlord/profile" : "/tenant/profile";
        notificationService.sendNotification(user, title, content, redirectUrl);
    }

    @Override
    @Transactional
    public User adminCreateUser(RegisterRequest request) {
        validateEmailDomain(request.getEmail());
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email đã được sử dụng.");
        }
        if (userRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new RuntimeException("Số điện thoại đã được sử dụng.");
        }

        UserRole role;
        try {
            role = UserRole.valueOf(request.getRole().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Vai trò không hợp lệ.");
        }

        User user = User.builder()
                .fullName(request.getFullName())
                .email(request.getEmail())
                .phoneNumber(request.getPhoneNumber())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .status(UserStatus.ACTIVE)
                .build();

        return userRepository.save(user);
    }

    @Override
    @Transactional
    public User adminUpdateUser(Long id, AdminUpdateUserRequest request) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (request.getPhoneNumber() != null &&
                !java.util.Objects.equals(user.getPhoneNumber(), request.getPhoneNumber()) &&
                userRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new RuntimeException("Số điện thoại đã được sử dụng.");
        }

        if (request.getFullName() != null && !request.getFullName().trim().isEmpty()) {
            user.setFullName(request.getFullName().trim());
        }
        user.setPhoneNumber(request.getPhoneNumber());
        
        if (request.getRole() != null && !request.getRole().isEmpty()) {
            try {
                user.setRole(UserRole.valueOf(request.getRole().toUpperCase()));
            } catch (Exception e) {
                // Ignore invalid role
            }
        }

        return userRepository.save(user);
    }

    @Override
    public TenantSearchResponse searchTenant(String identifier) {
        String callerEmail = SecurityUtils.getCurrentUser().getUsername();
        User caller = userRepository.findByEmail(callerEmail)
                .orElseThrow(() -> new ra.demo.exception.CustomException("Không tìm thấy tài khoản hiện tại.", 401));
        if (caller.getRole() != UserRole.ADMIN && caller.getEkycStatus() != EkycStatus.VERIFIED) {
            throw new ra.demo.exception.CustomException("Chủ trọ cần hoàn tất xác minh danh tính (eKYC) trước khi tra cứu thông tin khách thuê.", 403);
        }

        String query = identifier.trim();
        User tenant = userRepository.findByEmail(query)
                .orElseGet(() -> userRepository.findByPhoneNumber(query)
                        .orElseThrow(() -> new ra.demo.exception.CustomException("Không tìm thấy khách thuê với Email hoặc SĐT này.", 404)));

        if (tenant.getRole() != UserRole.TENANT) {
            throw new ra.demo.exception.CustomException("Tài khoản này không phải là khách thuê.", 400);
        }

        if (tenant.getEkycStatus() != ra.demo.model.enums.EkycStatus.VERIFIED) {
            String tenantName = tenant.getFullName() != null && !tenant.getFullName().isBlank() ? tenant.getFullName() : tenant.getEmail();
            throw new ra.demo.exception.CustomException("Tài khoản của khách thuê (" + tenantName + ") chưa được xác minh danh tính (eKYC). Vui lòng yêu cầu khách thuê hoàn tất xác minh eKYC trước khi tạo hợp đồng.", 400);
        }

        return TenantSearchResponse.builder()
                .fullName(tenant.getFullName())
                .phoneNumber(tenant.getPhoneNumber())
                .email(tenant.getEmail())
                .dob(tenant.getDob())
                .hktt(tenant.getHktt())
                .cmnd(tenant.getIdCardNumber())
                .cmndDate(tenant.getIdCardDate())
                .cmndPlace(tenant.getIdCardPlace())
                .ekycStatus(tenant.getEkycStatus() != null ? tenant.getEkycStatus().name() : "UNVERIFIED")
                .build();
    }

    @Override
    public User saveUser(User user) {
        return userRepository.save(user);
    }

    private void validateEmailDomain(String email) {
        if (email == null) {
            throw new RuntimeException("Email không được để trống.");
        }
        String emailClean = email.toLowerCase().trim();
        
        // 1. Basic format
        String emailRegex = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,6}$";
        if (!emailClean.matches(emailRegex)) {
            throw new RuntimeException("Email không đúng định dạng.");
        }
        
        // 2. Typos
        if (emailClean.endsWith("@gamil.com") || emailClean.endsWith("@gmal.com") || 
            emailClean.endsWith("@gamil.co") || emailClean.endsWith("@yaho.com") || 
            emailClean.endsWith("@yaho.co") || emailClean.endsWith("@hotamil.com") || 
            emailClean.endsWith("@outlok.com")) {
            throw new RuntimeException("Email chứa lỗi chính tả (ví dụ: gamil.com, gmal.com). Vui lòng kiểm tra lại.");
        }
        
        // 3. Domain suffix check
        String domain = emailClean.substring(emailClean.indexOf("@") + 1);
        if (!domain.endsWith(".com") && !domain.endsWith(".vn") && 
            !domain.endsWith(".edu") && !domain.endsWith(".net") && 
            !domain.endsWith(".org")) {
            throw new RuntimeException("Email phải sử dụng các đuôi tên miền hợp lệ (như .com, .vn, .edu, .net, .org).");
        }
    }
}
