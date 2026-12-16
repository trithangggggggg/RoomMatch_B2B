package ra.demo.scheduler;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.enums.RequestStatus;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.service.common.NotificationService;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

@Component
@RequiredArgsConstructor
public class ViewingFeedbackReminder {
    private final RentalRequestRepository requests;
    private final NotificationService notifications;

    @Scheduled(cron = "0 */10 * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void remind() {
        LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        for (RentalRequest request : requests.findDueForFeedback(RequestStatus.DEPOSIT_CONFIRMED, now.minusHours(24).toString())) {
            try {
                // The booking form stores a Vietnamese datetime-local. Legacy free text has no reliable due time.
                if (LocalDateTime.parse(request.getPreferredViewingTime()).plusHours(24).isAfter(now)) continue;
            } catch (DateTimeParseException invalidTime) {
                continue;
            }
            request.setFeedbackRemindedAt(now);
            notifications.sendNotification(request.getTenant(), "Phản hồi sau xem phòng",
                    "Bạn đã xem " + request.getRoom().getRoomName() + "? Hãy phản hồi để RoomMatch hỗ trợ bảo vệ cọc.",
                    "/tenant/requests");
        }
    }
}
