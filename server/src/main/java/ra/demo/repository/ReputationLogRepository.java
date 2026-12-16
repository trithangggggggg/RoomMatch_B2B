package ra.demo.repository;

import java.time.Instant;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import ra.demo.model.entity.ReputationLog;
import ra.demo.model.enums.ReputationEvent;

public interface ReputationLogRepository extends JpaRepository<ReputationLog, Long> {
    boolean existsByLandlordIdAndEventKey(Long landlordId, String eventKey);
    boolean existsByLandlordIdAndEventAndTenantIdAndOccurredAtAfter(
            Long landlordId, ReputationEvent event, Long tenantId, Instant cutoff);

    @Query("""
        select coalesce(sum(l.delta), 0) from ReputationLog l
        where l.landlordId = :owner and l.occurredAt >= :since and l.delta > 0
          and l.event <> ra.demo.model.enums.ReputationEvent.MONTHLY_RECOVERY
        """)
    long awarded(Long owner, Instant since);

    @Query("""
        select count(l) from ReputationLog l where l.landlordId = :owner
          and l.occurredAt >= :since and l.occurredAt < :until
          and l.event not in (ra.demo.model.enums.ReputationEvent.ESCROW_DISBURSED,
              ra.demo.model.enums.ReputationEvent.FIVE_STAR, ra.demo.model.enums.ReputationEvent.MONTHLY_RECOVERY)
        """)
    long violations(Long owner, Instant since, Instant until);

    Page<ReputationLog> findByLandlordIdOrderByIdDesc(Long id, Pageable pageable);
}
