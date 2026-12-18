package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.util.SecurityUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ContactAccessService {
    private static final List<RequestStatus> APPROVED = List.of(RequestStatus.ACCEPTED, RequestStatus.DEPOSIT_SUBMITTED);
    private static final List<RequestStatus> PAID = List.of(RequestStatus.DEPOSIT_CONFIRMED, RequestStatus.DISBURSED);
    private final RentalRequestRepository requests;
    private final ContractRepository contracts;

    public boolean canViewRoom(Room room) {
        User viewer = SecurityUtils.currentUserOrNull();
        if (viewer == null) return false;
        if (viewer.getRole() == UserRole.ADMIN || viewer.getId().equals(room.getLandlord().getId())) return true;
        return viewer.getRole() == UserRole.TENANT &&
                (requests.existsByTenantIdAndRoomIdAndStatusIn(viewer.getId(), room.getId(), PAID)
                || requests.existsByTenantIdAndRoomIdAndHoldStageIsNotNullAndStatusIn(viewer.getId(), room.getId(), APPROVED)
                || contracts.existsByTenantIdAndRoomIdAndStatus(viewer.getId(), room.getId(), ContractStatus.ACTIVE));
    }

    public boolean canShareInChat(Long tenantId, Long landlordId) {
        return requests.existsByTenantIdAndRoomLandlordIdAndStatusIn(tenantId, landlordId, PAID)
                || requests.existsByTenantIdAndRoomLandlordIdAndHoldStageIsNotNullAndStatusIn(tenantId, landlordId, APPROVED)
                || contracts.existsByTenantIdAndLandlordIdAndStatus(tenantId, landlordId, ContractStatus.ACTIVE);
    }
}
