package ra.demo.service.landlord;

import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;

public interface LandlordRoomService {
    RoomResponse createRoom(String email, RoomRequest request);
    RoomResponse updateRoom(String email, Long id, RoomRequest request);
    void deleteRoom(String email, Long id);
    RoomResponse changeRoomStatus(String email, Long id, String status);
    RoomResponse addRoomMedia(String email, Long roomId, MultipartFile file, boolean isCover) throws IOException;
    void deleteRoomImage(String email, Long imageId);
    Page<RoomResponse> getMyListings(String email, Pageable pageable);
    byte[] exportLandlordRoomsToExcel(String email) throws java.io.IOException;
}
