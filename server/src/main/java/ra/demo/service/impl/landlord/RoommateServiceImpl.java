package ra.demo.service.impl.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.RoommateRequest;
import ra.demo.model.dto.response.RoommateResponse;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Roommate;
import ra.demo.model.enums.ContractStatus;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RoommateRepository;
import ra.demo.service.landlord.RoommateService;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoommateServiceImpl implements RoommateService {

    private final RoommateRepository roommateRepository;
    private final ContractRepository contractRepository;

    @Override
    @Transactional
    public RoommateResponse addRoommate(Long userId, Long contractId, RoommateRequest request) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        checkPermission(contract, userId);

        if (contract.getStatus() != ContractStatus.ACTIVE) {
            throw new CustomException("Chỉ có thể thêm người ở ghép cho hợp đồng đang hiệu lực", 400);
        }

        if (roommateRepository.existsByContractIdAndCmnd(contractId, request.getCmnd())) {
            throw new CustomException("CMND/CCCD đã được đăng ký trong hợp đồng này", 400);
        }

        // Kiểm tra sức chứa (Người đại diện + số người ở ghép hiện tại)
        int currentOccupants = 1 + roommateRepository.countByContractId(contractId);
        Integer maxCapacity = contract.getRoom().getMaxCapacity();
        if (maxCapacity != null && currentOccupants >= maxCapacity) {
            throw new CustomException("Phòng đã đạt sức chứa tối đa (" + maxCapacity + " người)", 400);
        }

        Roommate roommate = Roommate.builder()
                .contract(contract)
                .fullName(request.getFullName())
                .dob(request.getDob())
                .cmnd(request.getCmnd())
                .phoneNumber(request.getPhoneNumber())
                .build();

        roommate = roommateRepository.save(roommate);
        return mapToResponse(roommate);
    }

    @Override
    public List<RoommateResponse> getRoommatesByContract(Long userId, Long contractId) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        
        checkPermission(contract, userId);

        return roommateRepository.findByContractId(contractId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void removeRoommate(Long userId, Long roommateId) {
        Roommate roommate = roommateRepository.findById(roommateId)
                .orElseThrow(() -> new CustomException("Không tìm thấy người ở ghép", 404));

        checkPermission(roommate.getContract(), userId);

        if (roommate.getContract().getStatus() != ContractStatus.ACTIVE) {
            throw new CustomException("Chỉ có thể xóa người ở ghép của hợp đồng đang hiệu lực", 400);
        }

        roommateRepository.delete(roommate);
    }

    private void checkPermission(Contract contract, Long userId) {
        boolean isTenant = contract.getTenant().getId().equals(userId);
        boolean isLandlord = contract.getLandlord().getId().equals(userId);

        if (!isTenant && !isLandlord) {
            throw new CustomException("Bạn không có quyền thao tác trên hợp đồng này", 403);
        }
    }

    private RoommateResponse mapToResponse(Roommate roommate) {
        return RoommateResponse.builder()
                .id(roommate.getId())
                .contractId(roommate.getContract().getId())
                .fullName(roommate.getFullName())
                .dob(roommate.getDob())
                .cmnd(roommate.getCmnd())
                .phoneNumber(roommate.getPhoneNumber())
                .createdAt(roommate.getCreatedAt())
                .build();
    }
}
