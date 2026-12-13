package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Roommate;

import java.util.List;

@Repository
public interface RoommateRepository extends JpaRepository<Roommate, Long> {
    List<Roommate> findByContractId(Long contractId);
    int countByContractId(Long contractId);
    boolean existsByCmnd(String cmnd);
    boolean existsByContractIdAndCmnd(Long contractId, String cmnd);
}
