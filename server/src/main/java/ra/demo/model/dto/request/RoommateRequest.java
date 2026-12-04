package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoommateRequest {
    @NotBlank(message = "Tên không được để trống")
    private String fullName;

    @NotBlank(message = "Ngày sinh không được để trống")
    private String dob;

    @NotBlank(message = "CMND/CCCD không được để trống")
    private String cmnd;

    @NotBlank(message = "Số điện thoại không được để trống")
    private String phoneNumber;
}
