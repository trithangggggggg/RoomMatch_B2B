package ra.demo.service.landlord;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.dto.response.ContractResponse;

public interface LandlordContractService {
    ContractResponse createContract(Long landlordId, ContractRequest request);
    Page<ContractResponse> getLandlordContracts(Long landlordId, Pageable pageable);
    void terminateContract(Long landlordId, Long contractId);
    void deleteContract(Long landlordId, Long contractId);
}
