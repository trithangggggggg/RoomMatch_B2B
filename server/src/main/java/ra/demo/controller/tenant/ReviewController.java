package ra.demo.controller.tenant;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.request.ReplyRequest;
import ra.demo.model.dto.request.ReviewRequest;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.ReviewResponse;
import ra.demo.model.entity.Review;
import ra.demo.service.tenant.ReviewService;

import java.security.Principal;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping("/room/{roomId}")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<?> addReview(
            Principal principal,
            @PathVariable Long roomId,
            @Valid @RequestBody ReviewRequest request
    ) {
        try {
            Review review = reviewService.addReview(
                    principal.getName(),
                    roomId,
                    request
            );

            return ResponseEntity.ok(ReviewResponse.fromEntity(review));

        } catch (Exception e) {

            return ResponseEntity.badRequest()
                    .body(new ApiResponse(false, e.getMessage()));

        }
    }

    @PutMapping("/{reviewId}/reply")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<?> replyToReview(
            Principal principal,
            @PathVariable Long reviewId,
            @Valid @RequestBody ReplyRequest request
    ) {

        try {

            Review review = reviewService.replyToReview(
                    principal.getName(),
                    reviewId,
                    request
            );

            return ResponseEntity.ok(ReviewResponse.fromEntity(review));

        } catch (Exception e) {

            return ResponseEntity.badRequest()
                    .body(new ApiResponse(false, e.getMessage()));

        }

    }

    @GetMapping("/room/{roomId}")
    public ResponseEntity<?> getRoomReviews(
            @PathVariable Long roomId
    ) {

        try {

            List<ReviewResponse> reviews = reviewService.getReviewsForRoom(roomId).stream()
                    .map(ReviewResponse::fromEntity)
                    .collect(Collectors.toList());

            return ResponseEntity.ok(reviews);

        } catch (Exception e) {

            return ResponseEntity.badRequest()
                    .body(new ApiResponse(false, e.getMessage()));

        }

    }

}
