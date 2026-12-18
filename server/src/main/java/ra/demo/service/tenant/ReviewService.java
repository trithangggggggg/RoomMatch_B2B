package ra.demo.service.tenant;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.ReplyRequest;
import ra.demo.model.dto.request.ReviewRequest;
import ra.demo.model.entity.Review;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.entity.Contract;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.ContractStatus;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.ReviewRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.repository.ContractRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReviewService {

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private ra.demo.service.common.ReputationService reputation;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private ContractRepository contractRepository;

    @Autowired
    private ra.demo.service.common.NotificationService notifications;

    @Transactional
    public Review addReview(String email, Long roomId, ReviewRequest request) {
        User tenant = userRepository.findLockedByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        Contract contract;
        if (request.getContractId() != null) {
            contract = contractRepository.findById(request.getContractId())
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin hợp đồng"));
            if (!contract.getRoom().getId().equals(roomId)) {
                throw new RuntimeException("Hợp đồng không khớp với phòng trọ");
            }
            if (!contract.getTenant().getId().equals(tenant.getId())) {
                throw new RuntimeException("Bạn không phải là khách thuê của hợp đồng này");
            }
            if (contract.getStatus() != ContractStatus.TERMINATED && contract.getStatus() != ContractStatus.EXPIRED) {
                throw new RuntimeException("Chỉ có thể đánh giá khi hợp đồng đã hủy hoặc hết hạn");
            }
            if (reviewRepository.existsByContractId(contract.getId())) {
                throw new RuntimeException("Hợp đồng này đã được đánh giá trước đó");
            }
        } else {
            // Tự động tìm hợp đồng hợp lệ
            List<Contract> contracts = contractRepository.findByTenantIdAndRoomId(tenant.getId(), roomId);
            contract = contracts.stream()
                    .filter(c -> c.getStatus() == ContractStatus.TERMINATED || c.getStatus() == ContractStatus.EXPIRED)
                    .filter(c -> !reviewRepository.existsByContractId(c.getId()))
                    .findFirst()
                    .orElseThrow(() -> new RuntimeException("Bạn không có hợp đồng đã kết thúc hoặc hết hạn cho phòng này, không thể đánh giá."));
        }

        Review review = Review.builder()
                .contract(contract)
                .tenant(tenant)
                .room(room)
                .rating(request.getRating())
                .comment(request.getComment())
                .build();

        reviewRepository.save(review);
        reputation.reviewed(review);
        notifications.sendNotification(room.getLandlord(), "Đánh giá mới", "Phòng " + room.getRoomName()
                + " vừa nhận đánh giá " + review.getRating() + " sao.", "/landlord/reviews");
        return review;
    }

    @Transactional
    public Review replyToReview(String email, Long reviewId, ReplyRequest request) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        Review review = reviewRepository.findLockedById(reviewId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin đánh giá"));

        if (!review.getRoom().getLandlord().getId().equals(landlord.getId())) {
            throw new RuntimeException("Bạn không sở hữu phòng trọ liên quan đến đánh giá này");
        }

        if (review.getReplyContent() != null && !review.getReplyContent().isBlank())
            throw new ra.demo.exception.CustomException("Đánh giá đã có phản hồi. Vui lòng tải lại.", 409);
        if (request.getReplyContent() == null || request.getReplyContent().isBlank())
            throw new RuntimeException("Vui lòng nhập phản hồi.");
        review.setReplyContent(request.getReplyContent().strip());
        notifications.sendNotification(review.getTenant(), "Chủ trọ đã phản hồi đánh giá",
                "Xem phản hồi tại " + review.getRoom().getRoomName(), "/rooms/" + review.getRoom().getId() + "#review-" + reviewId);
        review.setRepliedAt(LocalDateTime.now());

        return reviewRepository.save(review);
    }

    public List<Review> getReviewsForRoom(Long roomId) {
        return reviewRepository.findAllByRoomIdOrderByCreatedAtDesc(roomId);
    }

    public Page<Review> getAllReviewsForAdmin(String email, String search, Integer rating, Pageable pageable) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != ra.demo.model.enums.UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền truy cập");
        }

        return reviewRepository.searchReviews(search, rating, pageable);
    }

    @Transactional
    public void deleteReviewByAdmin(String email, Long id) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != ra.demo.model.enums.UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền truy cập");
        }

        Review review = reviewRepository.findLockedById(id).orElseThrow(() -> new RuntimeException("Không tìm thấy đánh giá"));
        notifications.sendNotification(review.getTenant(), "Đánh giá đã được kiểm duyệt",
                "Đánh giá tại " + review.getRoom().getRoomName() + " đã được gỡ.", "/tenant/contracts");
        reviewRepository.delete(review);
    }
}


