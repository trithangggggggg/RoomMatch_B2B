package ra.demo.model.dto.response;

import ra.demo.model.enums.LeakageSeverity;
import ra.demo.model.enums.LeakageStatus;
import ra.demo.model.enums.LeakageTrigger;
import ra.demo.model.enums.RequestStatus;

import java.time.Instant;

public record LeakageAlertResponse(
        Long id, Long rentalRequestId, String roomName, String landlordName, String tenantName,
        LeakageTrigger triggerType, LeakageSeverity severity, LeakageStatus status,
        String evidenceNote, int evidenceCount, String landlordAppealNote, Instant appealDeadlineAt,
        String adminNote, Instant createdAt, Instant resolvedAt, RequestStatus depositStatus, Double depositAmount,
        boolean depositCredited, boolean canAppeal, boolean canResolve) {}
