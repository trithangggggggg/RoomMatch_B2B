package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.LeakageAlertResponse;
import ra.demo.model.entity.LeakageAlert;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.*;
import ra.demo.repository.LeakageAlertRepository;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.admin.AdminRentalRequestService;
import ra.demo.util.SecurityUtils;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

import static ra.demo.model.enums.LeakageStatus.*;

@Service
@Transactional
@RequiredArgsConstructor
public class LeakageAlertService {
    private static final String ADMIN_LINK = "/admin/leakage-alerts";
    private static final String LANDLORD_LINK = "/landlord/leakage-alerts";
    private final LeakageAlertRepository alerts;
    private final RentalRequestRepository requests;
    private final InvoiceRepository invoices;
    private final UserRepository users;
    private final LeakageEvidenceService evidence;
    private final AdminRentalRequestService deposits;
    private final NotificationService notifications;
    private final AuditLogService audit;
    private final ReputationService reputation;
    private final ra.demo.repository.ContractRepository contracts;
    private final ra.demo.repository.AuditLogRepository logs;

    @Value("${admin.viewing-deposit:50000}")
    private double defaultDeposit;

    private User actor(UserRole required) {
        User user = SecurityUtils.getCurrentUser().getUser();
        if (user.getRole() != required) throw new CustomException("Bạn không có quyền thực hiện thao tác này.", 403);
        return user;
    }

    private static String note(String text) {
        String value = text == null ? "" : text.strip();
        if (value.length() > 3000) throw new CustomException("Nội dung tối đa 3.000 ký tự.");
        return value;
    }

    private void notifyAdmins(String title, String message, String link) {
        for (User admin : users.findByRole(UserRole.ADMIN)) {
            notifications.sendNotification(admin, title, message, link);
        }
    }

    // The caller holds the same room lock as contract creation. System reservations never enter here.
    public void landlordChangedStatus(Room room, RoomStatus next, User actor) {
        if (actor.getRole() != UserRole.LANDLORD || !actor.getId().equals(room.getLandlord().getId())
                || next == room.getStatus() || (next != RoomStatus.RENTED && next != RoomStatus.TEMPORARILY_HIDDEN
                && next != RoomStatus.INACTIVE)) return;
        LocalDateTime now = LocalDateTime.now();
        for (RentalRequest request : requests.findAllByRoomAndStatus(room, RequestStatus.DEPOSIT_CONFIRMED)) {
            LocalDateTime confirmed = request.getDepositConfirmedAt();
            if (confirmed == null) {
                // Legacy deposits only recorded the approval time in audit_logs.
                confirmed = logs.findFirstByEntityTypeAndEntityIdAndActionOrderByIdDesc(
                        "RentalRequest", request.getId(), "CONFIRM_DEPOSIT")
                        .map(ra.demo.model.entity.AuditLog::getCreatedAt).orElse(request.getCreatedAt());
            }
            if (confirmed == null || now.isBefore(confirmed) || now.isAfter(confirmed.plusDays(7))
                    || contracts.existsByRoomIdAndCreatedAtBetween(room.getId(), confirmed, confirmed.plusDays(7))) continue;
            boolean positive = request.getPostViewingFeedback() == ViewingFeedback.MATCHED_WAITING_CONTRACT;
            LeakageTrigger type = positive ? LeakageTrigger.POSITIVE_VIEWING_THEN_HIDDEN
                    : LeakageTrigger.ROOM_HIDDEN_AFTER_VIEWING;
            if (alerts.existsByRentalRequestIdAndTriggerType(request.getId(), type)) continue;
            LeakageAlert alert = new LeakageAlert();
            alert.setRentalRequest(request);
            alert.setRoom(room);
            alert.setTenant(request.getTenant());
            alert.setLandlord(room.getLandlord());
            alert.setTriggerType(type);
            alert.setSeverity(positive ? LeakageSeverity.HIGH : LeakageSeverity.MEDIUM);
            String detail = "LH" + request.getId() + " · Chủ trọ chuyển phòng sang " + next
                    + " trong 7 ngày sau duyệt cọc. Chưa có hợp đồng mới cho phòng."
                    + (positive ? " Khách đã xác nhận phòng đúng mô tả." : "");
            alert.setEvidenceNote(detail);
            alerts.save(alert);
            audit.record(actor.getEmail(), type.name(), "LeakageAlert", alert.getId(), detail);
            notifyAdmins("Cảnh báo né sàn", detail, ADMIN_LINK);
        }
    }

    public void feedback(Long requestId, ViewingFeedback feedback, String text, List<MultipartFile> images) {
        User tenant = actor(UserRole.TENANT);
        RentalRequest request = requests.findLockedById(requestId)
                .orElseThrow(() -> new CustomException("Không tìm thấy lịch hẹn.", 404));
        if (!tenant.getId().equals(request.getTenant().getId())) {
            throw new CustomException("Bạn không sở hữu lịch hẹn này.", 403);
        }
        boolean free = request.getStatus() == RequestStatus.ACCEPTED
                && request.getHoldStage() == HoldStage.VIEWING && !Instant.now().isBefore(request.getViewingAt());
        if (!free && request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED) {
            throw new CustomException("Chỉ phản hồi sau giờ hẹn đã duyệt.", 409);
        }
        if (request.getPostViewingFeedback() != null) throw new CustomException("Bạn đã phản hồi lịch hẹn này.", 409);
        if (feedback == null) throw new CustomException("Vui lòng chọn nội dung phản hồi.");
        if (feedback != ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM && images != null && !images.isEmpty()) {
            throw new CustomException("Ảnh chứng cứ chỉ dành cho báo cáo giao dịch ngoài sàn.");
        }
        request.setPostViewingFeedback(feedback);
        if (feedback == ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM) {
            LeakageAlert alert = new LeakageAlert();
            alert.setRentalRequest(request);
            alert.setTenant(request.getTenant());
            alert.setRoom(request.getRoom());
            alert.setLandlord(request.getRoom().getLandlord());
            alert.setTriggerType(LeakageTrigger.TENANT_REPORTED_OFF_PLATFORM);
            alert.setSeverity(LeakageSeverity.CRITICAL);
            alert.setEvidenceNote(note(text));
            alert.setEvidenceUrls(evidence.append(null, images, false));
            alerts.saveAndFlush(alert);
            notifyAdmins("Cảnh báo né sàn", "Khách báo bị ép giao dịch ngoài sàn tại lịch LH" + requestId, ADMIN_LINK);
        } else if (feedback == ViewingFeedback.MISMATCH_OR_UNAVAILABLE) {
            notifyAdmins(free ? "Phản hồi lịch miễn phí" : "Đề nghị hoàn cọc giữ phòng", "LH" + requestId + " không đúng mô tả hoặc đã hết phòng.",
                    "/admin/rental-requests");
        }
        audit.record(tenant.getEmail(), "VIEWING_FEEDBACK", "RentalRequest", requestId, feedback.name());
    }

    @Transactional(readOnly = true)
    public Page<LeakageAlertResponse> adminList(LeakageStatus status, Pageable page) {
        actor(UserRole.ADMIN);
        return (status == null ? alerts.findAll(page) : alerts.findByStatus(status, page)).map(a -> response(a, true));
    }

    @Transactional(readOnly = true)
    public Page<LeakageAlertResponse> landlordList(Pageable page) {
        User owner = actor(UserRole.LANDLORD);
        return alerts.findByLandlordIdAndAppealDeadlineAtIsNotNull(owner.getId(), page).map(a -> response(a, false));
    }

    @Transactional(readOnly = true)
    public List<LeakageEvidenceService.SignedImage> signedUrls(Long id) {
        actor(UserRole.ADMIN);
        LeakageAlert alert = alerts.findById(id).orElseThrow(() -> new CustomException("Không tìm thấy cảnh báo.", 404));
        return evidence.sign(alert.getEvidenceUrls());
    }

    private LeakageAlert locked(Long id) {
        return alerts.findLockedById(id).orElseThrow(() -> new CustomException("Không tìm thấy cảnh báo.", 404));
    }

    public void openAppeal(Long id) {
        User admin = actor(UserRole.ADMIN);
        LeakageAlert alert = locked(id);
        if (alert.getStatus() != OPEN) throw new CustomException("Cảnh báo đã được xử lý.", 409);
        alert.setStatus(APPEAL_PENDING);
        alert.setAppealDeadlineAt(Instant.now().plus(Duration.ofHours(48)));
        audit.record(admin.getEmail(), "OPEN_APPEAL", "LeakageAlert", id, alert.getAppealDeadlineAt().toString());
        notifications.sendNotification(alert.getLandlord(), "Bạn có 48 giờ để kháng nghị",
                "RoomMatch đang xác minh phản ánh giao dịch ngoài sàn cho lịch LH" + alert.getRentalRequest().getId()
                        + ". Vui lòng gửi giải trình và bằng chứng trong 48 giờ.", LANDLORD_LINK);
    }

    public void appeal(Long id, String text, List<MultipartFile> images) {
        User owner = actor(UserRole.LANDLORD);
        LeakageAlert alert = locked(id);
        if (!owner.getId().equals(alert.getLandlord().getId())) throw new CustomException("Bạn không sở hữu cảnh báo này.", 403);
        if (!alert.acceptsAppeal(Instant.now())) {
            throw new CustomException("Cảnh báo chưa mở kháng nghị hoặc đã hết hạn.", 409);
        }
        String explanation = note(text);
        if (explanation.isBlank()) throw new CustomException("Vui lòng nhập giải trình.");
        alert.setEvidenceUrls(evidence.append(alert.getEvidenceUrls(), images, true));
        alert.setLandlordAppealNote(explanation);
        alert.setStatus(INVESTIGATING);
        audit.record(owner.getEmail(), "APPEAL", "LeakageAlert", id, "Đã gửi giải trình");
        notifyAdmins("Chủ trọ đã kháng nghị", "Cần đối chiếu bằng chứng cho cảnh báo #" + id, ADMIN_LINK);
    }

    public void resolve(Long id, LeakageStatus decision, String text) {
        User admin = actor(UserRole.ADMIN);
        LeakageAlert alert = locked(id);
        if (decision != CONFIRMED_VIOLATION && decision != FALSE_POSITIVE) {
            throw new CustomException("Kết luận không hợp lệ.");
        }
        if (!alert.readyForDecision(Instant.now())) {
            throw new CustomException("Chỉ kết luận sau khi nhận kháng nghị hoặc hết 48 giờ. Không thể chốt lại.", 409);
        }
        alert.setAdminNote(note(text));
        if (decision == CONFIRMED_VIOLATION) {
            // Same transaction as the wallet refund, including its room, invoice and double-credit checks.
            RentalRequest request = requests.findLockedById(alert.getRentalRequest().getId()).orElseThrow();
            if (request.getStatus() != RequestStatus.REFUNDED && request.getHoldStage() != HoldStage.VIEWING) {
                if (request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED) {
                    throw new CustomException("Cọc không còn được giữ để hoàn trả.", 409);
                }
                deposits.adminRefundDeposit(admin.getEmail(), request.getId(), "Xác minh giao dịch ngoài sàn #" + id);
            }
            reputation.viewingPenalty(request, ReputationEvent.OFF_PLATFORM);
        }
        alert.setStatus(decision);
        alert.setResolvedAt(Instant.now());
        audit.record(admin.getEmail(), "RESOLVE_LEAKAGE", "LeakageAlert", id, decision.name());
        String result = decision == CONFIRMED_VIOLATION
                ? "Đã xác nhận vi phạm. Kiểm tra trạng thái giao dịch trong lịch hẹn." : "Không xác nhận vi phạm.";
        String message = "Lịch LH" + alert.getRentalRequest().getId() + ". " + result;
        notifications.sendNotification(alert.getTenant(), "Kết quả xác minh", message, "/tenant/requests");
        notifications.sendNotification(alert.getLandlord(), "Kết quả xác minh", message, LANDLORD_LINK);
    }

    private LeakageAlertResponse response(LeakageAlert alert, boolean admin) {
        RentalRequest request = alert.getRentalRequest();
        Instant now = Instant.now();
        return new LeakageAlertResponse(alert.getId(), request.getId(), alert.getRoom().getRoomName(),
                alert.getLandlord().getFullName(), admin ? alert.getTenant().getFullName() : null,
                alert.getTriggerType(), alert.getSeverity(), alert.getStatus(),
                admin ? alert.getEvidenceNote() : null, admin ? evidence.count(alert.getEvidenceUrls()) : 0,
                alert.getLandlordAppealNote(), alert.getAppealDeadlineAt(), admin ? alert.getAdminNote() : null,
                alert.getCreatedAt(), alert.getResolvedAt(), request.getStatus(),
                request.getHoldStage() == HoldStage.VIEWING ? 0d : request.getDepositAmount() == null ? defaultDeposit : request.getDepositAmount(),
                admin && invoices.existsByViewingRequestId(request.getId()),
                alert.acceptsAppeal(now), alert.readyForDecision(now));
    }
}
