package ra.demo.service.landlord;

import org.springframework.data.domain.Page;
import ra.demo.model.enums.RequestStatus;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RentalRequestResponse;

public interface LandlordRentalRequestService {
    void cancelPaidViewing(String email, Long id);
    Page<RentalRequestResponse> getLandlordRequests(String email, RequestStatus status, Pageable pageable);
    RentalRequestResponse updateRequestStatus(String email, Long id, String status, String rejectReason);
}
