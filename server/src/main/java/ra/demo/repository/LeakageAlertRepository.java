package ra.demo.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import ra.demo.model.entity.LeakageAlert;
import ra.demo.model.enums.LeakageStatus;

import java.util.Optional;

public interface LeakageAlertRepository extends JpaRepository<LeakageAlert, Long> {
    boolean existsByRentalRequestIdAndTriggerType(Long id, ra.demo.model.enums.LeakageTrigger type);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LeakageAlert> findLockedById(Long id);

    @Override
    @EntityGraph(attributePaths = {"rentalRequest", "room", "landlord", "tenant"})
    Page<LeakageAlert> findAll(Pageable pageable);

    @EntityGraph(attributePaths = {"rentalRequest", "room", "landlord", "tenant"})
    Page<LeakageAlert> findByStatus(LeakageStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"rentalRequest", "room", "landlord"})
    Page<LeakageAlert> findByLandlordIdAndAppealDeadlineAtIsNotNull(Long landlordId, Pageable pageable);
}
