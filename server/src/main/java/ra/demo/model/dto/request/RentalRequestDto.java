package ra.demo.model.dto.request;

import lombok.Data;

@Data
public class RentalRequestDto {
    private boolean directHold;
    @jakarta.validation.constraints.Size(max = 1000, message = "Lời nhắn tối đa 1.000 ký tự.")
    private String message;
    private String preferredViewingTime;
}

