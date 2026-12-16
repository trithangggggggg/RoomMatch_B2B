package ra.demo.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import ra.demo.model.entity.PlatformSettings;

public interface PlatformSettingsRepository extends JpaRepository<PlatformSettings, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<PlatformSettings> findLockedById(Long id);
}
