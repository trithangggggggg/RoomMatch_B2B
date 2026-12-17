package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {

    @NotBlank(message = "Email hoặc số điện thoại không được để trống")
    private String email;

    @NotBlank(message = "Mật khẩu không được để trống")
    private String password;
    private String otpCode;

    @com.fasterxml.jackson.annotation.JsonIgnore
    private String deviceCookie;
}

