package ra.demo.model.dto.request;

import jakarta.validation.constraints.*;

public record ChangeEmailRequest(@NotBlank @Email @Size(max = 100) String email,
                                 @NotBlank String currentPassword,
                                 String otpCode, boolean newAddress) {}
