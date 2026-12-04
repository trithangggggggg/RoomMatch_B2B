package ra.demo.service.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RoomResponse;

public interface AdminRoomService {
    void deleteRoomAndBanLandlord(String email, Long id);
    Page<RoomResponse> searchAllRoomsForAdmin(String status, Long landlordId, String search, Pageable pageable);
    RoomResponse changeRoomStatus(String email, Long id, String statusStr);
}
