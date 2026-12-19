package ra.demo.service.impl.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.common.ContractMapper;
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
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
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

        ContractResponse result = isAdmin || isTenant ? ContractMapper.forTenantOrAdmin(contract) : ContractMapper.forLandlord(contract);
        if (contract.getDocumentStyle() != null) {
            result.setDocumentPages(java.util.List.copyOf(contract.getDocumentPages()));
            result.setCustomTerms(contract.getCustomTerms());
            result.setLandlordInk(contract.getLandlordInk());
            result.setTenantInk(contract.getTenantInk());
        }
        return result;
    }
}

