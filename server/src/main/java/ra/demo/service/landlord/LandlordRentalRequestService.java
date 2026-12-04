package ra.demo.service.landlord;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RentalRequestResponse;

public interface LandlordRentalRequestService {
    Page<RentalRequestResponse> getLandlordRequests(String email, Pageable pageable);
    RentalRequestResponse updateRequestStatus(String email, Long id, String status, String rejectReason);
}
