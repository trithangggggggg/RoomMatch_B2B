package ra.demo.service.common;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Room;

import java.util.Set;

public interface CommonRoomService {
    RoomResponse getRoomDetails(Long id);
    Page<RoomResponse> searchRooms(String search, Double priceMin, Double priceMax, Double areaMin, Double areaMax, Set<Long> amenityIds, Double lat, Double lng, Double radius, Pageable pageable);
    RoomResponse mapToRoomResponse(Room room);
}
