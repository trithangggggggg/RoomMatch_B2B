package ra.demo.service.tenant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.ContractResponse;

public interface TenantContractService {
    Page<ContractResponse> getTenantContracts(Long tenantId, Pageable pageable);
    ContractResponse confirmContract(Long tenantId, Long contractId);
    ContractResponse confirmContract(Long tenantId, Long contractId, String ink);
    ContractResponse rejectContract(Long tenantId, Long contractId, String reason);
}
