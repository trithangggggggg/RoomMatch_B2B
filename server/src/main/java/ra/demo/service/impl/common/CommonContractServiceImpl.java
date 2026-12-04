package ra.demo.service.impl.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.User;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.CommonContractService;

@Service
@RequiredArgsConstructor
public class CommonContractServiceImpl implements CommonContractService {

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;

    @Override
    public ContractResponse getContractDetails(Long contractId, String userEmail) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        // Kiểm tra quyền truy cập: chỉ Landlord hoặc Tenant thuộc hợp đồng, hoặc Admin mới được xem
        User currentUser = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new CustomException("Không tìm thấy người dùng", 404));

        boolean isAdmin = currentUser.getRole() == UserRole.ADMIN;
        boolean isLandlord = contract.getLandlord().getId().equals(currentUser.getId());
        boolean isTenant = contract.getTenant().getId().equals(currentUser.getId());

        if (!isAdmin && !isLandlord && !isTenant) {
            throw new CustomException("Bạn không có quyền xem hợp đồng này", 403);
        }

        return mapToResponse(contract);
    }

    public ContractResponse mapToResponse(Contract contract) {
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

