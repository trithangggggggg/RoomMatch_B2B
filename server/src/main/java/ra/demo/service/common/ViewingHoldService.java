package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.enums.*;
import ra.demo.repository.*;

import java.time.*;

import static ra.demo.model.enums.HoldStage.*;
import static ra.demo.model.enums.RequestStatus.*;

@Service
@RequiredArgsConstructor
public class ViewingHoldService {
    public enum Action { INTEREST, DECLINE, RESCHEDULE, APPROVE, REJECT, REQUEST_REVIEW, RESUME, NOT_RECEIVED }

    private final RentalRequestRepository requests;
    private final RoomRepository rooms;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AuditLogService audit;
    @Value("${admin.viewing-deposit:50000}") private double amount;

    public static Instant futureTime(String value) {
        try {
            Instant time = LocalDateTime.parse(value == null ? "" : value).atZone(PaymentTerms.ZONE).toInstant();
            if (time.isAfter(Instant.now())) return time;
        } catch (DateTimeException invalid) {
            throw new CustomException("Vui lòng chọn ngày và giờ xem hợp lệ.");
        }
        throw new CustomException("Giờ xem phải ở tương lai (giờ Việt Nam).");
    }

    @Transactional
    public void act(String email, Long id, Action action, String time) {
        var actor = users.findByEmail(email).orElseThrow();
        var room = rooms.findForMediaUpdate(requests.roomIdFor(id).orElseThrow()).orElseThrow();
        var r = requests.findLockedById(id).orElseThrow();
        boolean owner = action == Action.APPROVE || action == Action.REJECT;
        var landlord = room.getLandlord();
        if (action == Action.NOT_RECEIVED) {
            if (actor.getRole() != UserRole.ADMIN) throw new CustomException("Chỉ quản trị viên được đối soát.", 403);
            require(r.getStatus() == DEPOSIT_SUBMITTED && r.getHoldStage() == VERIFYING);
            r.setStatus(REJECTED);
            r.setRejectReason("Đã kiểm tra sao kê và chưa thấy tiền. Nếu đã chuyển, gửi biên lai cho Sàn. Không chuyển thêm.");
            audit.record(email, "DEPOSIT_NOT_RECEIVED", "RentalRequest", id, "LH" + id);
            notifications.sendNotification(r.getTenant(), "Đối soát LH" + id, r.getRejectReason(), "/tenant/requests");
            notifications.sendNotification(landlord, "Đóng lượt giữ phòng", "Chưa nhận được cọc LH" + id, "/landlord/requests");
            return;
        }
        if (action == Action.RESUME) {
            if (actor.getRole() != UserRole.ADMIN) throw new CustomException("Chỉ quản trị viên được gia hạn.", 403);
            require(r.getHoldStage() == REVIEW && r.getStatus() == DEPOSIT_CONFIRMED && r.getLandlordCancelledAt() == null);
            r.setHoldStage(SIGNING);
            r.setStageDeadline(Instant.now().plus(Duration.ofDays(1)));
            audit.record(email, "RESUME_SIGNING", "RentalRequest", id, "LH" + id);
            String notice = "Hai bên có thêm 24 giờ để ký hợp đồng cho phòng " + room.getRoomName();
            notifications.sendNotification(landlord, "Gia hạn ký", notice, "/landlord/requests");
            notifications.sendNotification(r.getTenant(), "Gia hạn ký", notice, "/tenant/requests");
            return;
        }
        if (actor.getRole() != (owner ? UserRole.LANDLORD : UserRole.TENANT)
                || !actor.getId().equals((owner ? landlord : r.getTenant()).getId()))
            throw new CustomException("Bạn không có quyền thay đổi lịch này.", 403);

        Instant now = Instant.now();
        String message;
        if (action == Action.REQUEST_REVIEW) {
            require(r.getStatus() == DEPOSIT_CONFIRMED && r.getHoldStage() == SIGNING && r.getLandlordCancelledAt() == null);
            review(r, "Người thuê đề nghị xem xét hoàn cọc");
            message = "Người thuê đề nghị Sàn xem xét hoàn cọc.";
        } else {
            boolean direct = owner && r.getStatus() == PENDING && r.getHoldStage() == INTERESTED
                    && r.getStageDeadline() != null && now.isBefore(r.getStageDeadline());
            require(direct || (r.getStatus() == ACCEPTED && r.getHoldStage() != null));
            if (owner) require(r.getHoldStage() == INTERESTED);
            else require(r.getHoldStage() == VIEWING || r.getHoldStage() == INTERESTED);
            message = switch (action) {
                case INTEREST -> {
                    require(r.getHoldStage() == VIEWING && r.getPostViewingFeedback() != ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM
                            && r.getPostViewingFeedback() != ViewingFeedback.MISMATCH_OR_UNAVAILABLE && !now.isBefore(r.getViewingAt())
                            && room.getStatus() == RoomStatus.DISPLAYING);
                    r.setHoldStage(INTERESTED);
                    yield "Khách đã xem và muốn thuê. Hãy duyệt hoặc từ chối giữ phòng.";
                }
                case RESCHEDULE -> {
                    require(r.getHoldStage() == VIEWING && r.getPostViewingFeedback() == null
                            && room.getStatus() == RoomStatus.DISPLAYING);
                    r.setViewingAt(futureTime(time));
                    r.setPreferredViewingTime(time);
                    r.setStatus(PENDING);
                    r.setStageDeadline(now.plus(Duration.ofDays(1)));
                    yield "Khách đề nghị đổi giờ xem. Hãy duyệt lại lịch mới.";
                }
                case DECLINE -> {
                    r.setStatus(CANCELLED);
                    yield "Khách đã kết thúc lịch, không giữ phòng.";
                }
                case REJECT -> {
                    r.setStatus(REJECTED);
                    r.setStageDeadline(null);
                    r.setRejectReason("Chủ trọ từ chối giữ phòng. Bạn chưa phải trả phí.");
                    yield r.getRejectReason();
                }
                case APPROVE -> {
                    if (room.getStatus() != RoomStatus.DISPLAYING ||
                            requests.findAllByRoom(room).stream().anyMatch(RentalRequest::blocksNewHold))
                        throw new CustomException("Phòng không còn trống hoặc có khách khác đang thanh toán.", 409);
                    require(Double.isFinite(amount) && amount > 0);
                    r.setStatus(ACCEPTED);
                    r.setHoldStage(PAYMENT_DUE);
                    r.setDepositAmount(amount);
                    r.setStageDeadline(now.plus(Duration.ofMinutes(30)));
                    yield "Đã duyệt giữ phòng. Bạn có 30 phút để chuyển cọc qua Trozi.";
                }
                default -> throw new IllegalStateException();
            };
        }
        audit.record(email, action.name(), "RentalRequest", id, "LH" + id);
        notifications.sendNotification(owner ? r.getTenant() : landlord, room.getRoomName() + " · LH" + id,
                message, owner ? "/tenant/requests" : "/landlord/requests");
    }

    private void require(boolean ok) {
        if (!ok) throw new CustomException("Chưa đến giờ xem hoặc yêu cầu không còn phù hợp. Hãy kiểm tra lại lịch.", 409);
    }

    private void review(RentalRequest r, String reason) {
        r.setHoldStage(REVIEW);
        r.setStageDeadline(null);
        for (var admin : users.findByRole(UserRole.ADMIN))
            notifications.sendNotification(admin, reason, "Đối soát cọc LH" + r.getId(), "/admin/rental-requests");
    }

    @Transactional
    public void expire(Long id) {
        var r = requests.findLockedById(id).orElse(null);
        if (r == null || r.getStageDeadline() == null || Instant.now().isBefore(r.getStageDeadline())) return;
        String message;
        if (r.getStatus() == DEPOSIT_CONFIRMED && r.getHoldStage() == SIGNING) {
            message = "Quá 24 giờ chưa ký. Sàn sẽ rà soát khoản cọc, vui lòng không chuyển thêm.";
            review(r, "Quá hạn ký hợp đồng");
        } else if (r.getStatus() == PENDING || (r.getStatus() == ACCEPTED && r.getHoldStage() == PAYMENT_DUE)) {
            message = r.getStatus() == PENDING ? "Hết hạn duyệt yêu cầu." :
                    "Đã hết hạn cọc. Nếu đã chuyển, hãy gửi biên lai cho Sàn để đối soát.";
            r.setStatus(REJECTED);
            r.setRejectReason(message);
            r.setStageDeadline(null);
        } else return;
        notifications.sendNotification(r.getTenant(), "Lịch LH" + id, message, "/tenant/requests");
        notifications.sendNotification(r.getRoom().getLandlord(), "Lịch LH" + id, message, "/landlord/requests");
    }
}
