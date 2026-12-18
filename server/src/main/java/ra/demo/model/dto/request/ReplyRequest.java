package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ReplyRequest {
    @NotBlank(message = "Nội dung phản hồi không được để trống")
    @jakarta.validation.constraints.Size(max = 1000, message = "Phản hồi tối đa 1.000 ký tự.")
    private String replyContent;
}

