package ra.demo.service.impl.tenant;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.RentalRequestDto;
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
import ra.demo.service.common.CommonRentalRequestService;
import ra.demo.service.tenant.TenantRentalRequestService;

import java.util.List;

@Service
public class TenantRentalRequestServiceImpl implements TenantRentalRequestService {
    @org.springframework.beans.factory.annotation.Value("${admin.viewing-deposit:50000}") private Double adminViewingDeposit;

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private ra.demo.repository.InvoiceRepository invoices;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Override
    @Transactional
    public RentalRequest createRequest(String email, Long roomId, RentalRequestDto dto) {
        User tenant = userRepository.findLockedByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (invoices.existsByContractTenantIdAndFalseClaimRestrictionThroughGreaterThanEqual(
                tenant.getId(), java.time.LocalDate.now(ra.demo.service.common.PaymentTerms.ZONE))) {
            throw new ra.demo.exception.CustomException(
                    "Quyền đặt lịch mới đang tạm dừng theo kết quả xác minh khiếu nại. Vui lòng xem thông báo từ Sàn.", 403);
        }

        Room room = roomRepository.findForMediaUpdate(roomId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        if (room.isSampleListing()) {
            throw new ra.demo.exception.CustomException("Phòng mẫu không nhận lịch xem hoặc giữ phòng.", 409);
        }
        if (room.getLandlord().getId().equals(tenant.getId())) {
            throw new RuntimeException("Bạn không thể gửi yêu cầu thuê phòng của chính mình");
        }

        if (room.getStatus() != RoomStatus.DISPLAYING) {
            throw new RuntimeException("Phòng trọ này hiện tại không khả dụng để thuê");
        }

        var active = List.of(RequestStatus.PENDING, RequestStatus.ACCEPTED, RequestStatus.DEPOSIT_SUBMITTED);
        if (rentalRequestRepository.countByTenantAndHoldStageIsNotNullAndStatusIn(tenant, active) >= 5)
            throw new RuntimeException("Bạn có 5 lịch đang mở. Hãy kết thúc lịch không còn nhu cầu trước khi đặt thêm.");
        if (rentalRequestRepository.findAllByRoom(room).stream().anyMatch(r ->
                r.getTenant().getId().equals(tenant.getId()) && active.contains(r.getStatus()))) {
            throw new RuntimeException("Bạn đang có một yêu cầu thuê chờ xử lý cho phòng trọ này rồi.");
        }

        RentalRequest request = RentalRequest.builder()
                .tenant(tenant)
                .room(room)
                .message(dto.getMessage())
                .preferredViewingTime(dto.isDirectHold() ? null : dto.getPreferredViewingTime())
                .viewingAt(dto.isDirectHold() ? null : ra.demo.service.common.ViewingHoldService.futureTime(dto.getPreferredViewingTime()))
                .holdStage(dto.isDirectHold() ? ra.demo.model.enums.HoldStage.INTERESTED : ra.demo.model.enums.HoldStage.VIEWING)
                .stageDeadline(java.time.Instant.now().plus(java.time.Duration.ofDays(1)))
                .status(RequestStatus.PENDING)
                .build();

        RentalRequest saved = rentalRequestRepository.save(request);

        notificationService.sendNotification(
                room.getLandlord(),
                dto.isDirectHold() ? "Yêu cầu giữ phòng trực tiếp" : "Lịch xem phòng mới",
                "Người thuê " + tenant.getFullName() + (dto.isDirectHold() ? " muốn giữ ngay phòng " : " đã gửi lịch xem miễn phí cho phòng ") + room.getRoomName(),
                "/landlord/requests"
        );

        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RentalRequestResponse> getMyRequests(String email, Pageable pageable) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));
        return rentalRequestRepository.findAllByTenant(tenant, pageable)
                .map(commonRentalRequestService::mapToResponse);
    }

    @Override
    @Transactional
    public RentalRequest cancelRequest(String email, Long id) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getTenant().getId().equals(tenant.getId())) {
            throw new RuntimeException("Bạn không có quyền hủy yêu cầu này");
        }

        if (request.getStatus() != RequestStatus.PENDING) {
            throw new RuntimeException("Chỉ có thể hủy yêu cầu đang chờ xử lý");
        }

        request.setStatus(RequestStatus.CANCELLED);
        return rentalRequestRepository.save(request);
    }

    @Override
    @Transactional
    public void deleteRequest(String email, Long id) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getTenant().getId().equals(user.getId()) &&
            !request.getRoom().getLandlord().getId().equals(user.getId()) &&
            user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không có quyền xóa lịch hẹn này");
        }

        if (request.getStatus() != RequestStatus.CANCELLED && request.getStatus() != RequestStatus.REJECTED) {
            throw new RuntimeException("Chỉ có thể xóa lịch hẹn đã hủy hoặc đã bị từ chối. Không thể xóa giao dịch đang hoạt động hoặc đã phát sinh đặt cọc.");
        }

        if (request.getPostViewingFeedback() != null || request.getDepositAmount() != null)
            throw new RuntimeException("Cần lưu lịch sử để đối soát giao dịch và phản hồi.");
        rentalRequestRepository.delete(request);
    }

    @Override
    @Transactional
    public RentalRequestResponse tenantConfirmDeposit(String email, Long id) {
        User tenant = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        roomRepository.findForMediaUpdate(rentalRequestRepository.roomIdFor(id).orElseThrow()).orElseThrow();
        RentalRequest request = rentalRequestRepository.findLockedById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getTenant().getId().equals(tenant.getId())) {
            throw new RuntimeException("Bạn không có quyền thao tác trên yêu cầu này");
        }

        if (request.getStatus() != RequestStatus.ACCEPTED) {
            throw new RuntimeException("Chỉ có thể đặt cọc cho yêu cầu đã được chấp nhận");
        }

        if (request.getRoom().getStatus() != RoomStatus.DISPLAYING) {
            throw new RuntimeException("Phòng này hiện đã được đặt cọc hoặc không còn trống để giao dịch.");
        }

        if (request.getHoldStage() != null && !request.paymentOpen())
            throw new RuntimeException("Chỉ chuyển tiền khi chủ trọ đã duyệt giữ phòng và mã còn hạn.");
        boolean anotherDepositPending = rentalRequestRepository.findAllByRoom(request.getRoom()).stream()
                .anyMatch(other -> !other.getId().equals(request.getId()) &&
                        (other.getStatus() == RequestStatus.DEPOSIT_SUBMITTED || other.getStatus() == RequestStatus.DEPOSIT_CONFIRMED || other.paymentOpen()));
        if (anotherDepositPending) {
            throw new RuntimeException("Phòng này hiện đang có khách thuê khác chờ xác nhận cọc giữ chỗ.");
        }

        if (request.getHoldStage() == null) request.setDepositAmount(adminViewingDeposit);
        else {
            request.setHoldStage(ra.demo.model.enums.HoldStage.VERIFYING);
            request.setStageDeadline(null);
        }
        request.setStatus(RequestStatus.DEPOSIT_SUBMITTED);
        RentalRequest saved = rentalRequestRepository.save(request);

        List<User> admins = userRepository.findByRole(UserRole.ADMIN);
        for (User admin : admins) {
            notificationService.sendNotification(
                    admin,
                    "Yêu cầu duyệt cọc giữ phòng",
                    "Khách thuê " + tenant.getFullName() +
                    " báo đã chuyển khoản cọc giữ phòng cho: " + request.getRoom().getRoomName() + ".",
                    "/admin/rental-requests"
            );
        }

        return commonRentalRequestService.mapToResponse(saved);
    }
}
