package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;

public interface AdminRoomService {
    RoomResponse updateListing(Long id, RoomRequest request);
    void deleteRoomAndBanLandlord(String email, Long id);
    Page<RoomResponse> searchAllRoomsForAdmin(String status, Long landlordId, String search, Pageable pageable);
    RoomResponse changeRoomStatus(String email, Long id, String statusStr);
}
