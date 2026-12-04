package ra.demo.model.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class RoomReviewsResponse {

    private Double averageRating;

    private Long totalReviews;

    private List<ReviewResponse> reviews;

}
