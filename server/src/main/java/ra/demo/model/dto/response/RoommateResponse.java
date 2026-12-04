package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoommateResponse {
    private Long id;
    private Long contractId;
    private String fullName;
    private String dob;
    private String cmnd;
    private String phoneNumber;
    private LocalDateTime createdAt;
}
