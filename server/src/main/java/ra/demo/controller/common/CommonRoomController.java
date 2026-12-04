package ra.demo.controller.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.service.common.CommonRoomService;

import java.util.Set;

@RestController
@RequestMapping("/api/rooms")
public class CommonRoomController {

    @Autowired
    private CommonRoomService commonRoomService;

    @GetMapping
    public ResponseEntity<?> searchRooms(
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "priceMin", required = false) Double priceMin,
            @RequestParam(value = "priceMax", required = false) Double priceMax,
            @RequestParam(value = "areaMin", required = false) Double areaMin,
            @RequestParam(value = "areaMax", required = false) Double areaMax,
            @RequestParam(value = "amenityIds", required = false) Set<Long> amenityIds,
            @RequestParam(value = "lat", required = false) Double lat,
            @RequestParam(value = "lng", required = false) Double lng,
            @RequestParam(value = "radius", required = false) Double radius,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "sortBy", defaultValue = "createdAt") String sortBy,
            @RequestParam(value = "direction", defaultValue = "DESC") String direction) {

        Sort sort = direction.equalsIgnoreCase("ASC") ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        sort = sort.and(Sort.by("id").descending());
        Pageable pageable = PageRequest.of(page, size, sort);

        Page<RoomResponse> result = commonRoomService.searchRooms(search, priceMin, priceMax, areaMin, areaMax, amenityIds, lat, lng, radius, pageable);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getRoomDetails(@PathVariable Long id) {
        try {
            RoomResponse response = commonRoomService.getRoomDetails(id);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
