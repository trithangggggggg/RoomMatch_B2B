package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ReplyRequest {
    @NotBlank(message = "Nội dung phản hồi không được để trống")
    private String replyContent;
}

