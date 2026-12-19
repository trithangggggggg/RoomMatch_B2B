package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.enums.RequestStatus;

public interface AdminRentalRequestService {
    Page<RentalRequestResponse> getAdminRequests(String email, String search, RequestStatus status, ra.demo.model.enums.HoldStage stage, Pageable pageable);
    void adminRefundDeposit(String email, Long id, String reason);
    void adminRefundDeposit(String email, Long id, String reason, boolean verifiedMismatch);
    void receiveDeposit(Long id, double amount);
    RentalRequestResponse adminConfirmDeposit(String email, Long id);
}
