package ra.demo.service.common;

import ra.demo.model.dto.response.ContractResponse;

public interface CommonContractService {
    ContractResponse getContractDetails(Long contractId, String userEmail);
}

