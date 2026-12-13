package ra.demo.service.common;

import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;

public interface CommonRentalRequestService {
    RentalRequestResponse getRequestById(String email, Long id);
    RentalRequestResponse mapToResponse(RentalRequest request);
}
