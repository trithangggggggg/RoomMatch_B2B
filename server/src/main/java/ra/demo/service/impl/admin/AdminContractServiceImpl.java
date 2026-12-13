package ra.demo.service.impl.admin;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.model.entity.Contract;
import ra.demo.repository.ContractRepository;
import ra.demo.service.admin.AdminContractService;

@Service
@RequiredArgsConstructor
public class AdminContractServiceImpl implements AdminContractService {

    private final ContractRepository contractRepository;

    @Override
    public Page<ContractResponse> getAdminContracts(Pageable pageable) {
        return contractRepository.findAll(pageable).map(this::mapToResponse);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void updateNotes(Long id, String notes) {
        Contract contract = contractRepository.findById(id).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        contract.setNotes(notes);
    }

    private ContractResponse mapToResponse(Contract contract) {
        boolean reviewed = contract.getReview() != null;
        int headcount = 1 + (contract.getRoommates() != null ? contract.getRoommates().size() : 0);

        return ContractResponse.builder()
                .id(contract.getId())
                .roomId(contract.getRoom().getId())
                .roomName(contract.getRoom().getRoomName())
                .roomAddress(contract.getRoom().getAddress())
                .landlordId(contract.getLandlord().getId())
                .landlordName(contract.getLandlord().getFullName())
                .landlordPhone(contract.getLandlord().getPhoneNumber())
                .tenantId(contract.getTenant().getId())
                .tenantName(contract.getTenant().getFullName())
                .tenantPhone(contract.getTenant().getPhoneNumber())
                .tenantEmail(contract.getTenant().getEmail())
                .startDate(contract.getStartDate())
                .endDate(contract.getEndDate())
                .depositAmount(contract.getDepositAmount())
                .monthlyRent(contract.getMonthlyRent())
                .status(contract.getStatus())
                .notes(contract.getNotes())
                .landlordDob(contract.getLandlordDob())
                .landlordHktt(contract.getLandlordHktt())
                .landlordCmnd(contract.getLandlordCmnd())
                .landlordCmndDate(contract.getLandlordCmndDate())
                .landlordCmndPlace(contract.getLandlordCmndPlace())
                .tenantDob(contract.getTenantDob())
                .tenantHktt(contract.getTenantHktt())
                .tenantCmnd(contract.getTenantCmnd())
                .tenantCmndDate(contract.getTenantCmndDate())
                .tenantCmndPlace(contract.getTenantCmndPlace())
                .floorNumber(contract.getFloorNumber())
                .roomNumber(contract.getRoomNumber())
                .paymentMethod(contract.getPaymentMethod())
                .electricityPrice(contract.getElectricityPrice())
                .waterPrice(contract.getWaterPrice())
                .internetPrice(contract.getRoom().getInternetPrice())
                .cleaningFee(contract.getRoom().getCleaningFee())
                .headcount(headcount)
                .reviewed(reviewed)
                .createdAt(contract.getCreatedAt())
                .build();
    }
}
