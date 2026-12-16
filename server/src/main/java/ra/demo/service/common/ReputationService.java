package ra.demo.service.common;

import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import static ra.demo.model.enums.ReputationEvent.*;
import static ra.demo.service.common.PaymentTerms.ZONE;

@Service
@Transactional
@RequiredArgsConstructor
public class ReputationService {
    private final UserRepository users;
    private final RoomRepository rooms;
    private final InvoiceRepository invoices;
    private final ReviewRepository reviews;
    private final ReputationLogRepository logs;
    private final EntityManager em;

    public record Entry(ReputationEvent event, int delta, int scoreAfter, Instant occurredAt) {}
    public record Summary(int score, List<Entry> history) {}

    @Transactional(readOnly = true)
    public Summary summary(Long id) {
        var user = users.findById(id).orElseThrow();
        var history = logs.findByLandlordIdOrderByIdDesc(id, PageRequest.of(0, 20))
                .map(l -> new Entry(l.getEvent(), l.getDelta(), l.getScoreAfter(), l.getOccurredAt()));
        return new Summary(user.getReputationScore(), history.getContent());
    }

    private User lock(Long ownerId) {
        // The author may already be a managed entity from a room/contract loaded before the lock.
        em.flush();
        User owner = users.findLockedById(ownerId).orElseThrow();
        em.refresh(owner);
        return owner;
    }

    public void settled(Invoice invoice) {
        if (!Boolean.TRUE.equals(invoice.getIsFirstInvoice()) || !"PLATFORM".equals(invoice.getPaymentRecipient())
                || invoice.getStatus() != InvoiceStatus.PAID) return;
        Contract contract = invoice.getContract();
        if (invoice.getPayoutStatus() == PayoutStatus.DISBURSED) {
            User owner = lock(contract.getLandlord().getId());
            reward(owner, contract, ESCROW_DISBURSED);
            if (reviews.existsByContractIdAndRating(contract.getId(), 5)) reward(owner, contract, FIVE_STAR);
        } else if (invoice.getPayoutStatus() == PayoutStatus.REFUNDED && Boolean.TRUE.equals(invoice.getCancelledBeforeStart())) {
            apply(lock(contract.getLandlord().getId()), contract.getTenant().getId(),
                    EARLY_TERMINATION, contract.getId().toString(), EARLY_TERMINATION.points);
        }
    }

    public void reviewed(Review review) {
        if (!Integer.valueOf(5).equals(review.getRating())) return;
        var contract = review.getContract();
        User owner = lock(contract.getLandlord().getId());
        if (invoices.existsByContractIdAndIsFirstInvoiceTrueAndPaymentRecipientAndStatusAndPayoutStatus(
                contract.getId(), "PLATFORM", InvoiceStatus.PAID, PayoutStatus.DISBURSED))
            reward(owner, contract, FIVE_STAR);
    }

    private void reward(User owner, Contract contract, ReputationEvent event) {
        var now = ZonedDateTime.now(ZONE);
        Long tenant = contract.getTenant().getId();
        if (owner.getId().equals(tenant) || logs.existsByLandlordIdAndEventAndTenantIdAndOccurredAtAfter(
                owner.getId(), event, tenant, now.minusMonths(12).toInstant())) return;
        long earned = logs.awarded(owner.getId(), start(YearMonth.from(now)));
        int remaining = Math.max(0, 15 - (int) earned);
        apply(owner, tenant, event, contract.getId().toString(), Math.min(event.points, remaining));
    }

    public void viewingPenalty(RentalRequest request, ReputationEvent event) {
        if (event != CANCELLED_VIEWING && event != VERIFIED_MISMATCH && event != OFF_PLATFORM)
            throw new IllegalArgumentException("Không phải sự kiện xem phòng");
        apply(lock(request.getRoom().getLandlord().getId()), request.getTenant().getId(),
                event, request.getId().toString(), event.points);
    }

    private static Instant start(YearMonth month) {
        return month.atDay(1).atStartOfDay(ZONE).toInstant();
    }

    public void recover(Long ownerId, YearMonth month) {
        User owner = lock(ownerId);
        if (!month.isBefore(YearMonth.now(ZONE)) || owner.getRole() != UserRole.LANDLORD
                || owner.getStatus() != UserStatus.ACTIVE || owner.getReputationScore() >= 80) return;
        if (!rooms.existsByLandlordIdAndStatusInAndCreatedAtBefore(ownerId,
                List.of(RoomStatus.DISPLAYING, RoomStatus.RENTED), month.plusMonths(1).atDay(1).atStartOfDay())) return;
        if (logs.violations(ownerId, start(month), start(month.plusMonths(1))) > 0) return;
        apply(owner, null, MONTHLY_RECOVERY, month.toString(), Math.min(2, 80 - owner.getReputationScore()));
    }

    private void apply(User owner, Long tenant, ReputationEvent event, String reference, int points) {
        String key = event.name() + ":" + reference;
        if (logs.existsByLandlordIdAndEventKey(owner.getId(), key)) return;
        int before = owner.getReputationScore();
        int after = Math.clamp(before + points, 0, 100);
        owner.setReputationScore(after);
        // Record zero deltas too, so a clamped violation still prevents monthly recovery.
        logs.save(ReputationLog.builder().landlordId(owner.getId()).tenantId(tenant).event(event)
                .eventKey(key).delta(after - before).scoreAfter(after).occurredAt(Instant.now()).build());
    }
}
