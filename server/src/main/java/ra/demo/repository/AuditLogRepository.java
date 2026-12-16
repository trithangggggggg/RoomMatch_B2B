package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.AuditLog;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    java.util.List<AuditLog> findTop20ByActionOrderByIdDesc(String action);
    java.util.Optional<AuditLog> findFirstByEntityTypeAndEntityIdAndActionOrderByIdDesc(
            String entityType, Long entityId, String action);
    Page<AuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
