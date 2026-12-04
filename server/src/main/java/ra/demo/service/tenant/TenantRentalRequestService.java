package ra.demo.service.tenant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.RentalRequestDto;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;

public interface TenantRentalRequestService {
    RentalRequest createRequest(String email, Long roomId, RentalRequestDto dto);
    Page<RentalRequestResponse> getMyRequests(String email, Pageable pageable);
    RentalRequest cancelRequest(String email, Long id);
    void deleteRequest(String email, Long id);
    RentalRequestResponse tenantConfirmDeposit(String email, Long id);
}
