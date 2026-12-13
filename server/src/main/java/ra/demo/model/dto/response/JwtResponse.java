package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JwtResponse {
    private String token;
    private String refreshToken;
    private String type = "Bearer";
    private Long id;
    private String fullName;
    private String email;
    private String phoneNumber;
    private String role;
    private String avatar;
    private ra.demo.model.enums.EkycStatus ekycStatus;
}

