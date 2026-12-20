package ra.demo.service.impl.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.admin.AdminRentalRequestService;
import ra.demo.service.common.CommonRentalRequestService;

import java.util.List;

@Service
public class AdminRentalRequestServiceImpl implements AdminRentalRequestService {

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Override
    @Transactional(readOnly = true)
    public Page<RentalRequestResponse> getAdminRequests(String email, String search, RequestStatus status, ra.demo.model.enums.HoldStage stage, Pageable pageable) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền truy cập");
        }

        return rentalRequestRepository.searchAllRequestsForAdmin(search, status, stage, pageable)
                .map(commonRentalRequestService::mapToResponse);
    }

    @Override
    @Transactional
    public RentalRequestResponse adminConfirmDeposit(String email, Long id) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền thực hiện hành động này");
        }

        return confirm(email, id, null);
    }

    @Autowired private ra.demo.repository.ContractRepository contracts;
    @Autowired private ra.demo.repository.InvoiceRepository invoices;
    @Autowired private ra.demo.service.common.AuditLogService audit;
    @Autowired private ra.demo.service.common.ReputationService reputation;
    @org.springframework.beans.factory.annotation.Value("${admin.viewing-deposit:50000}") private double fallback;

    @Override
    @Transactional
    public void receiveDeposit(Long id, double amount) {
        confirm("SEPAY", id, amount);
    }

    @Override
    @Transactional
    public void adminRefundDeposit(String email, Long id, String reason) {
        adminRefundDeposit(email, id, reason, false);
    }

    @Override
    @Transactional
    public void adminRefundDeposit(String email, Long id, String reason, boolean verifiedMismatch) {
        Room room = roomRepository.findForMediaUpdate(rentalRequestRepository.roomIdFor(id).orElseThrow()).orElseThrow();
        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new ra.demo.exception.CustomException("Không tìm thấy cọc",404));
        if (request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED && request.getStatus() != RequestStatus.DEPOSIT_SUBMITTED)
            throw new ra.demo.exception.CustomException("Cọc không thể hoàn",409);
        if (invoices.existsByViewingRequestId(id))
            throw new ra.demo.exception.CustomException("Cọc đã khấu trừ trên hóa đơn kỳ đầu. Không thể hoàn lần hai.",409);

        if (request.getHoldStage() != null && !contracts.findByRoomIdAndStatus(room.getId(),
                ra.demo.model.enums.ContractStatus.PENDING_CONFIRM).isEmpty())
            throw new ra.demo.exception.CustomException("Cần đóng dự thảo hợp đồng trước khi hoàn tiền.", 409);
        if (verifiedMismatch) {
            if (request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED
                    || request.getPostViewingFeedback() != ra.demo.model.enums.ViewingFeedback.MISMATCH_OR_UNAVAILABLE
                    || reason == null || reason.isBlank())
                throw new ra.demo.exception.CustomException("Cần phản hồi sai mô tả và lý do xác minh.", 409);
            reputation.viewingPenalty(request, ra.demo.model.enums.ReputationEvent.VERIFIED_MISMATCH);
            audit.record(email, "VERIFIED_MISMATCH", "RentalRequest", id, reason);
        }
        request.setStatus(RequestStatus.REFUNDED);
        request.setStageDeadline(null);
        request.setRejectReason(reason);
        if (request.getDepositAmount() == null) request.setDepositAmount(fallback);
        if (room.getStatus() == RoomStatus.TEMPORARILY_HIDDEN && !Boolean.TRUE.equals(room.getHiddenByAdmin())
                && contracts.findByRoomIdAndStatus(room.getId(), ra.demo.model.enums.ContractStatus.ACTIVE).isEmpty()
                && contracts.findByRoomIdAndStatus(room.getId(), ra.demo.model.enums.ContractStatus.PENDING_CONFIRM).isEmpty()
                && rentalRequestRepository.findAllByRoomAndStatus(room, RequestStatus.DEPOSIT_CONFIRMED).isEmpty()) {
            room.setStatus(RoomStatus.DISPLAYING);
            roomRepository.save(room);
        }
        rentalRequestRepository.save(request);
        audit.record(email, "REFUND_DEPOSIT", "RentalRequest", id, reason);
        String message = "Đã hoàn cọc cho phòng " + room.getRoomName() + ". " + reason;
        notificationService.sendNotification(request.getTenant(), "Hoàn cọc", message, "/tenant/requests");
        notificationService.sendNotification(room.getLandlord(), "Hoàn cọc", message, "/landlord/requests");
    }

    private RentalRequestResponse confirm(String email, Long id, Double amount) {
        Room room = roomRepository.findForMediaUpdate(rentalRequestRepository.roomIdFor(id).orElseThrow()).orElseThrow();
        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        double expected = request.getDepositAmount() == null ? fallback : request.getDepositAmount();
        boolean due = amount != null && request.paymentOpen();
        if (amount != null && (!Double.isFinite(amount) || amount != expected ||
                (!due && request.getStatus() != RequestStatus.DEPOSIT_SUBMITTED))) {
            if (request.getHoldStage() == ra.demo.model.enums.HoldStage.PAYMENT_DUE
                    || request.getHoldStage() == ra.demo.model.enums.HoldStage.VERIFYING)
                for (User admin : userRepository.findByRole(UserRole.ADMIN))
                    notificationService.sendNotification(admin, "Cần đối soát cọc LH" + id,
                            "Giao dịch sai số tiền hoặc quá hạn. Kiểm tra sao kê trước khi xử lý.", "/admin/rental-requests");
            return null;
        }
        if (!due && request.getStatus() != RequestStatus.DEPOSIT_SUBMITTED) {
            throw new RuntimeException("Yêu cầu này chưa được khai báo đặt cọc");
        }


        if (room.getStatus() != RoomStatus.DISPLAYING) {
            throw new RuntimeException("Không thể duyệt cọc vì phòng hiện không còn ở trạng thái Đang hiển thị.");
        }

        request.setDepositAmount(expected);
        audit.record(email, "CONFIRM_DEPOSIT", "RentalRequest", id, "LH" + id);
        request.setStatus(RequestStatus.DEPOSIT_CONFIRMED);
        if (request.getHoldStage() != null) {
            request.setHoldStage(ra.demo.model.enums.HoldStage.SIGNING);
            request.setStageDeadline(java.time.Instant.now().plus(java.time.Duration.ofDays(1)));
        }
        request.setDepositConfirmedAt(java.time.LocalDateTime.now());
        RentalRequest saved = rentalRequestRepository.save(request);

        room.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
        roomRepository.save(room);

        notificationService.sendNotification(
                request.getTenant(),
                "Duyệt cọc giữ phòng thành công",
                "Cọc giữ phòng của bạn tại " + request.getRoom().getRoomName() + " đã được xác nhận. Phòng đã được giữ cho bạn.",
                "/tenant/requests"
        );

        List<RentalRequest> otherRequests = rentalRequestRepository.findAllByRoom(room);
        for (RentalRequest otherReq : otherRequests) {
            if (!otherReq.getId().equals(request.getId()) && 
                (otherReq.getStatus() == RequestStatus.PENDING || 
                 otherReq.getStatus() == RequestStatus.ACCEPTED)) {
                
                otherReq.setStatus(RequestStatus.REJECTED);
                otherReq.setStageDeadline(null);
                otherReq.setRejectReason("Phòng đã được đặt cọc bởi khách thuê khác.");
                rentalRequestRepository.save(otherReq);
                
                notificationService.sendNotification(
                        otherReq.getTenant(),
                        "Yêu cầu thuê phòng bị hủy",
                        "Phòng " + room.getRoomName() + " đã được đặt cọc bởi người khác. Yêu cầu của bạn đã bị hủy.",
                        "/tenant/requests"
                );
            }
        }

        notificationService.sendNotification(
                request.getRoom().getLandlord(),
                "Khách thuê đặt cọc giữ phòng",
                "Khách thuê " + request.getTenant().getFullName() + " đã đặt cọc giữ phòng " + request.getRoom().getRoomName() + ".",
                "/landlord/requests"
        );

        return commonRentalRequestService.mapToResponse(saved);
    }
}
