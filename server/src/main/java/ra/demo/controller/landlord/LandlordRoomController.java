package ra.demo.controller.landlord;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.service.landlord.LandlordRoomService;
import ra.demo.service.common.UploadService;

import java.io.IOException;
import java.security.Principal;

@RestController
@RequestMapping("/api/rooms")
@PreAuthorize("hasRole('LANDLORD')")
public class LandlordRoomController {

    @Autowired
    private LandlordRoomService landlordRoomService;

    @Autowired
    private UploadService uploadService;

    @PostMapping
    public ResponseEntity<?> createRoom(Principal principal, @Valid @RequestBody RoomRequest request) {
        try {
            RoomResponse response = landlordRoomService.createRoom(principal.getName(), request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateRoom(Principal principal, @PathVariable Long id, @Valid @RequestBody RoomRequest request) {
        try {
            RoomResponse response = landlordRoomService.updateRoom(principal.getName(), id, request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteRoom(Principal principal, @PathVariable Long id) {
        try {
            landlordRoomService.deleteRoom(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa phòng trọ thành công (Đã cập nhật trạng thái Ngừng hoạt động)."));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> changeRoomStatus(Principal principal, @PathVariable Long id, @RequestParam("status") String status) {
        try {
            RoomResponse response = landlordRoomService.changeRoomStatus(principal.getName(), id, status);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/my-listings")
    public ResponseEntity<?> getMyListings(
            Principal principal,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<RoomResponse> result = landlordRoomService.getMyListings(principal.getName(), pageable);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/landlord/export")
    public ResponseEntity<byte[]> exportLandlordRoomsToExcel(Principal principal) {
        try {
            byte[] excelData = landlordRoomService.exportLandlordRoomsToExcel(principal.getName());
            return ResponseEntity.ok()
                    .header("Content-Disposition", "attachment; filename=Danh_sach_phong.xlsx")
                    .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                    .body(excelData);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }

    @PostMapping("/{id}/images")
    public ResponseEntity<?> uploadRoomImage(
            Principal principal,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "isCover", defaultValue = "false") boolean isCover) {
        try {
            if (file.isEmpty()) {
                return ResponseEntity.badRequest().body(new ApiResponse(false, "Vui lòng chọn tệp tin ảnh"));
            }

            String imageUrl = uploadService.uploadImage(file);
            RoomResponse response = landlordRoomService.addRoomImage(principal.getName(), id, imageUrl, isCover);
            return ResponseEntity.ok(response);
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(new ApiResponse(false, "Không thể lưu hình ảnh: " + e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/images/{imageId}")
    public ResponseEntity<?> deleteRoomImage(Principal principal, @PathVariable Long imageId) {
        try {
            landlordRoomService.deleteRoomImage(principal.getName(), imageId);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa hình ảnh phòng trọ thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
