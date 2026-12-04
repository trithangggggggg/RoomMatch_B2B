package ra.demo.service.landlord;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;

public interface LandlordRoomService {
    RoomResponse createRoom(String email, RoomRequest request);
    RoomResponse updateRoom(String email, Long id, RoomRequest request);
    void deleteRoom(String email, Long id);
    RoomResponse changeRoomStatus(String email, Long id, String status);
    RoomResponse addRoomImage(String email, Long roomId, String imageUrl, boolean isCover);
    void deleteRoomImage(String email, Long imageId);
    Page<RoomResponse> getMyListings(String email, Pageable pageable);
    byte[] exportLandlordRoomsToExcel(String email) throws java.io.IOException;
}
