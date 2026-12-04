package ra.demo.model.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class TenantSearchResponse {
    private String fullName;
    private String phoneNumber;
    private String email;
    private String dob;
    private String hktt;
    private String cmnd;
    private String cmndDate;
    private String cmndPlace;
    private String ekycStatus;
}
