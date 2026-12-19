package ra.demo.service.impl.admin;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.common.ContractMapper;
import ra.demo.model.entity.Contract;
import ra.demo.repository.ContractRepository;
import ra.demo.service.admin.AdminContractService;

@Service
@RequiredArgsConstructor
public class AdminContractServiceImpl implements AdminContractService {

    private final ContractRepository contractRepository;

    @Override
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Page<ContractResponse> getAdminContracts(ra.demo.model.enums.ContractStatus status, String search, Pageable pageable) {
        return contractRepository.searchForAdmin(status, search, pageable).map(ContractMapper::forAdminList);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void updateNotes(Long id, String notes) {
        Contract contract = contractRepository.findLockedById(id).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        contract.setAdminNotes(notes);
    }
}
