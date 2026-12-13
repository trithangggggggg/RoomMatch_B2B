package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.ContractResponse;

public interface AdminContractService {
    void updateNotes(Long id, String notes);
    Page<ContractResponse> getAdminContracts(Pageable pageable);
}
