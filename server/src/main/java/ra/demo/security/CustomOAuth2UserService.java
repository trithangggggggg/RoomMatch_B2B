package ra.demo.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import ra.demo.model.entity.User;
import ra.demo.model.enums.AuthProvider;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.UserRepository;

import java.util.Optional;
import java.util.UUID;

@Service
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    @Lazy
    private PasswordEncoder passwordEncoder;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        try {
            return processOAuth2User(userRequest, oAuth2User);
        } catch (Exception ex) {
            throw new OAuth2AuthenticationException(ex.getMessage());
        }
    }

    private OAuth2User processOAuth2User(OAuth2UserRequest userRequest, OAuth2User oAuth2User) {
        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        AuthProvider provider = registrationId.equalsIgnoreCase("google") ? AuthProvider.GOOGLE : AuthProvider.FACEBOOK;

        String email = "";
        String name = "";
        String providerId = "";

        if (provider == AuthProvider.GOOGLE) {
            Boolean emailVerified = oAuth2User.getAttribute("email_verified");
            if (Boolean.FALSE.equals(emailVerified)) {
                throw new RuntimeException("Email Google chưa được xác thực");
            }
            email = oAuth2User.getAttribute("email");
            name = oAuth2User.getAttribute("name");
            providerId = oAuth2User.getAttribute("sub");
        } else {
            // Facebook
            email = oAuth2User.getAttribute("email");
            name = oAuth2User.getAttribute("name");
            providerId = oAuth2User.getAttribute("id");
        }

        if (email == null || email.isEmpty()) {
            throw new RuntimeException("Email not found from OAuth2 provider");
        }

        Optional<User> userOptional = userRepository.findByEmail(email);
        User user;
        if (userOptional.isPresent()) {
            user = userOptional.get();
            if (user.getRole() == UserRole.ADMIN) {
                throw new RuntimeException("Tài khoản quản trị viên không được phép đăng nhập qua OAuth2");
            }
            if (user.getStatus() != UserStatus.ACTIVE) {
                throw new RuntimeException("Tài khoản đã bị khóa hoặc chưa được kích hoạt");
            }
        } else {
            user = new User();
            user.setEmail(email);
            user.setFullName(name);
            user.setProvider(provider);
            user.setProviderId(providerId);
            user.setRole(UserRole.TENANT); // Default role
            user.setStatus(UserStatus.ACTIVE);
            user.setEkycStatus(EkycStatus.UNVERIFIED);
            user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString())); // Random password for OAuth2 users
            // Generate a random phone number since it's required by our DB schema and unique constraint
            user.setPhoneNumber("OAUTH_" + UUID.randomUUID().toString().substring(0, 8)); 
            
            user = userRepository.save(user);
        }

        return new CustomUserDetails(user, oAuth2User.getAttributes());
    }
}
