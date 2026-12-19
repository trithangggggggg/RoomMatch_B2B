package ra.demo.service.impl.landlord;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.exception.CustomException;
import ra.demo.model.enums.ReputationEvent;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.common.CommonRentalRequestService;
import ra.demo.service.landlord.LandlordRentalRequestService;

@Service
public class LandlordRentalRequestServiceImpl implements LandlordRentalRequestService {

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Autowired private ra.demo.repository.InvoiceRepository invoices;
    @Autowired private ra.demo.service.common.ReputationService reputation;

    @Override
    @Transactional
    public void cancelPaidViewing(String email, Long id) {
        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new CustomException("Không tìm thấy lịch hẹn.", 404));
        User owner = request.getRoom().getLandlord();
        if (!owner.getEmail().equals(email) || owner.getRole() != UserRole.LANDLORD)
            throw new CustomException("Bạn không sở hữu lịch hẹn này.", 403);
        if (request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED || request.getLandlordCancelledAt() != null
                || invoices.existsByViewingRequestId(id))
            throw new CustomException("Lịch đã hủy, chưa duyệt cọc hoặc đã gộp cọc vào hóa đơn.", 409);
        // Keep the deposit in the wallet until an administrator confirms the actual refund.
        request.setLandlordCancelledAt(java.time.LocalDateTime.now());
        request.setStageDeadline(null);
        reputation.viewingPenalty(request, ReputationEvent.CANCELLED_VIEWING);
        notificationService.sendNotification(request.getTenant(), "Chủ trọ đã hủy lịch LH" + id,
                "Sàn đang giữ cọc chờ hoàn lại cho bạn.", "/tenant/requests");
        for (var admin : userRepository.findByRole(UserRole.ADMIN))
            notificationService.sendNotification(admin, "Cần hoàn cọc LH" + id,
                    "Chủ trọ đã hủy giao dịch có cọc.", "/admin/wallet");
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RentalRequestResponse> getLandlordRequests(String email, RequestStatus status, Pageable pageable) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));
        return rentalRequestRepository.findAllByLandlord(landlord, status, pageable)
                .map(commonRentalRequestService::mapToResponse);
    }

    @Override
    @Transactional
    public RentalRequestResponse updateRequestStatus(String email, Long id, String statusStr, String rejectReason) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getRoom().getLandlord().getId().equals(landlord.getId()) && landlord.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu phòng trọ liên quan đến yêu cầu này");
        }

        RequestStatus newStatus;
        try {
            newStatus = RequestStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái yêu cầu không hợp lệ");
        }

        if (newStatus != RequestStatus.ACCEPTED && newStatus != RequestStatus.REJECTED) {
            throw new RuntimeException("Chủ trọ chỉ được phép Chấp nhận (ACCEPTED) hoặc Từ chối (REJECTED) yêu cầu xem phòng");
        }

        if (request.getStatus() != RequestStatus.PENDING) {
            throw new RuntimeException("Yêu cầu này đã được xử lý rồi");
        }

        if (request.getStageDeadline() != null && !java.time.Instant.now().isBefore(request.getStageDeadline()))
            throw new RuntimeException("Yêu cầu đã hết hạn.");
        if (newStatus == RequestStatus.ACCEPTED && request.getHoldStage() == ra.demo.model.enums.HoldStage.INTERESTED)
            throw new RuntimeException("Vui lòng dùng chức năng Duyệt giữ phòng.");
        if (newStatus == RequestStatus.ACCEPTED && request.getHoldStage() != null
                && (request.getRoom().getStatus() != ra.demo.model.enums.RoomStatus.DISPLAYING
                || !java.time.Instant.now().isBefore(request.getViewingAt())))
            throw new RuntimeException("Phòng không còn trống hoặc đã qua giờ hẹn. Vui lòng hẹn lại.");
        request.setStageDeadline(null);
        request.setStatus(newStatus);

        if (newStatus == RequestStatus.ACCEPTED) {
            notificationService.sendNotification(
                    request.getTenant(),
                    "Đã duyệt lịch xem phòng",
                    (request.getHoldStage() == null ? "Chủ trọ đã duyệt lịch tại " :
                            "Xem miễn phí. Mở lịch để xem địa chỉ và liên hệ chủ trọ tại ") + request.getRoom().getRoomName(),
                    "/tenant/requests"
            );

        } else if (newStatus == RequestStatus.REJECTED) {
            request.setRejectReason(rejectReason != null ? ra.demo.util.ContactLeakageFilter.mask(rejectReason) : "Chủ trọ từ chối yêu cầu.");

            notificationService.sendNotification(
                    request.getTenant(),
                    "Yêu cầu thuê phòng bị từ chối",
                    "Yêu cầu thuê phòng của bạn tại: " + request.getRoom().getRoomName() + " đã bị từ chối. Lý do: " + request.getRejectReason(),
                    "/tenant/requests"
            );
        }

        RentalRequest saved = rentalRequestRepository.save(request);
        return commonRentalRequestService.mapToResponse(saved);
    }
}
