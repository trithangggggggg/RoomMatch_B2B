package ra.demo.controller.tenant;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.service.tenant.FavoriteService;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/favorites")
@PreAuthorize("isAuthenticated()")
public class FavoriteController {

    @Autowired
    private FavoriteService favoriteService;

    @GetMapping
    public ResponseEntity<?> getFavorites(Principal principal) {
        try {
            List<RoomResponse> favorites = favoriteService.getFavorites(principal.getName());
            return ResponseEntity.ok(favorites);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PostMapping("/{roomId}")
    public ResponseEntity<?> addFavorite(Principal principal, @PathVariable Long roomId) {
        try {
            favoriteService.addFavorite(principal.getName(), roomId);
            return ResponseEntity.ok(new ApiResponse(true, "Đã thêm phòng vào danh sách yêu thích"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/{roomId}")
    public ResponseEntity<?> removeFavorite(Principal principal, @PathVariable Long roomId) {
        try {
            favoriteService.removeFavorite(principal.getName(), roomId);
            return ResponseEntity.ok(new ApiResponse(true, "Đã xóa phòng khỏi danh sách yêu thích"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}

