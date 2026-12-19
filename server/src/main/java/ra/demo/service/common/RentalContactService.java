package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.RentalContact;
import ra.demo.model.entity.TenantAlias;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.TenantAliasRepository;
import ra.demo.repository.UserRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class RentalContactService {
    private final ContractRepository contracts;
    private final TenantAliasRepository aliases;
    private final UserRepository users;

    public List<RentalContact> contacts(User user) {
        return user.getRole() == UserRole.LANDLORD ? contracts.contactsForLandlord(user.getId())
                : contracts.contactsForTenant(user.getId());
    }

    @Transactional
    public void rename(Long landlordId, Long tenantId, String rawName) {
        String name = rawName.strip();
        var landlord = users.findLockedById(landlordId).orElseThrow();
        if (!contracts.existsByTenantIdAndLandlordIdAndStatus(tenantId, landlordId, ContractStatus.ACTIVE)) {
            throw new CustomException("Chỉ có thể đặt tên cho khách đang thuê phòng của bạn.", 403);
        }
        var alias = aliases.findByLandlordIdAndTenantId(landlordId, tenantId);
        if (name.isEmpty()) {
            alias.ifPresent(aliases::delete);
        } else if (alias.isPresent()) {
            alias.get().rename(name);
        } else {
            aliases.save(new TenantAlias(landlord, users.getReferenceById(tenantId), name));
        }
    }
}
