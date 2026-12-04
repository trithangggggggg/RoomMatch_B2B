package ra.demo.model.dto.response;


import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ReviewResponse {

    private Long id;

    private Long roomId;

    private String roomName;

    private Long tenantId;

    private String tenantName;

    private String tenantAvatar;

    private Integer rating;

    private String comment;

    private String replyContent;

    private LocalDateTime createdAt;

    private LocalDateTime repliedAt;
}