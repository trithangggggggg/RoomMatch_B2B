package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.ContractResponse;

public interface AdminContractService {
    Page<ContractResponse> getAdminContracts(Pageable pageable);
}
