package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ra.demo.model.entity.CompanyContact;

public interface CompanyContactRepository extends JpaRepository<CompanyContact, Long> {
}
