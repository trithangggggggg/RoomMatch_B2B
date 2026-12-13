package ra.demo.service.landlord;

import ra.demo.model.dto.request.RoommateRequest;
import ra.demo.model.dto.response.RoommateResponse;

import java.util.List;

public interface RoommateService {
    RoommateResponse addRoommate(Long userId, Long contractId, RoommateRequest request);
    List<RoommateResponse> getRoommatesByContract(Long userId, Long contractId);
    void removeRoommate(Long userId, Long roommateId);
}
