package ra.demo.model.dto.response;

import lombok.Builder;
import lombok.Data;
import ra.demo.model.entity.Review;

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

    private TenantSummary tenant;

    private Integer rating;

    private String comment;

    private String replyContent;

    private LocalDateTime createdAt;

    private LocalDateTime repliedAt;

    @Data
    @Builder
    public static class TenantSummary {
        private Long id;
        private String fullName;
        private String avatar;
    }

    public static ReviewResponse fromEntity(Review review) {
        TenantSummary tenantSummary = review.getTenant() != null
                ? TenantSummary.builder()
                    .id(review.getTenant().getId())
                    .fullName(review.getTenant().getFullName())
                    .avatar(review.getTenant().getAvatar())
                    .build()
                : null;

        return ReviewResponse.builder()
                .id(review.getId())
                .roomId(review.getRoom() != null ? review.getRoom().getId() : null)
                .roomName(review.getRoom() != null ? review.getRoom().getRoomName() : null)
                .tenantId(review.getTenant() != null ? review.getTenant().getId() : null)
                .tenantName(review.getTenant() != null ? review.getTenant().getFullName() : null)
                .tenantAvatar(review.getTenant() != null ? review.getTenant().getAvatar() : null)
                .tenant(tenantSummary)
                .rating(review.getRating())
                .comment(review.getComment())
                .replyContent(review.getReplyContent())
                .createdAt(review.getCreatedAt())
                .repliedAt(review.getRepliedAt())
                .build();
    }
}
