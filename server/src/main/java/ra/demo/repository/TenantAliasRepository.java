package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.TenantAlias;
import java.util.Optional;

public interface TenantAliasRepository extends JpaRepository<TenantAlias, Long> {
    Optional<TenantAlias> findByLandlordIdAndTenantId(Long landlordId, Long tenantId);
}
