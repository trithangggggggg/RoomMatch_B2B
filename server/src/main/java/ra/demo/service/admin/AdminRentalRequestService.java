package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.enums.RequestStatus;

public interface AdminRentalRequestService {
    Page<RentalRequestResponse> getAdminRequests(String email, String search, RequestStatus status, Pageable pageable);
    RentalRequestResponse adminConfirmDeposit(String email, Long id);
}
