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
    public Page<ContractResponse> getAdminContracts(Pageable pageable) {
        return contractRepository.findAll(pageable).map(ContractMapper::forTenantOrAdmin);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void updateNotes(Long id, String notes) {
        Contract contract = contractRepository.findById(id).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        contract.setNotes(notes);
    }
}
