package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.ConciergeRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import ra.demo.model.enums.*;
import java.time.LocalDateTime;

public interface ConciergeRequestRepository extends JpaRepository<ConciergeRequest, Long> {
    @Query("""
        SELECT c FROM ConciergeRequest c WHERE (:type IS NULL OR c.type = :type)
          AND (:status IS NULL OR c.status = :status)
          AND (CAST(:since AS timestamp) IS NULL OR c.createdAt >= :since)
          AND (CAST(:search AS string) IS NULL OR
               LOWER(CONCAT(COALESCE(c.requesterName,''), ' ', c.contactInfo, ' ', COALESCE(c.locationOrLink,'')))
               LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
        """)
    Page<ConciergeRequest> search(ConciergeType type, ConciergeStatus status, String search,
                                  LocalDateTime since, Pageable pageable);
}
