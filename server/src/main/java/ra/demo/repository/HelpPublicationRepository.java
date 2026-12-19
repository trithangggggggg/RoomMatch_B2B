package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.HelpPublication;

public interface HelpPublicationRepository extends JpaRepository<HelpPublication, Long> {}
