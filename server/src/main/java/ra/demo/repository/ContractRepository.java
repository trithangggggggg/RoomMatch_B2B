package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Contract;
import ra.demo.model.enums.ContractStatus;

import java.util.List;

@Repository
public interface ContractRepository extends JpaRepository<Contract, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Contract> findLockedById(Long id);

    Page<Contract> findByLandlordId(Long landlordId, Pageable pageable);
    Page<Contract> findByTenantId(Long tenantId, Pageable pageable);
    List<Contract> findByRoomIdAndStatus(Long roomId, ContractStatus status);
    boolean existsByRoomIdAndCreatedAtBetween(Long roomId, java.time.LocalDateTime from, java.time.LocalDateTime to);
    List<Contract> findByTenantIdAndRoomId(Long tenantId, Long roomId);
    List<Contract> findByStatus(ContractStatus status);
    boolean existsByLandlordIdAndStatus(Long landlordId, ContractStatus status);
    boolean existsByTenantIdAndRoomIdAndStatus(Long tenantId, Long roomId, ContractStatus status);
    boolean existsByTenantIdAndLandlordIdAndStatus(Long tenantId, Long landlordId, ContractStatus status);
}
