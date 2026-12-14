package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.HomepageConfig;

public interface HomepageConfigRepository extends JpaRepository<HomepageConfig, Long> {
}
