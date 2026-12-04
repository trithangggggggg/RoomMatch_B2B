package ra.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.entity.Notification;
import ra.demo.service.common.NotificationService;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    @GetMapping
    public ResponseEntity<?> getMyNotifications(Principal principal) {
        try {
            List<Notification> notifications = notificationService.getNotificationsForUser(principal.getName());
            return ResponseEntity.ok(notifications);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(Principal principal, @PathVariable Long id) {
        try {
            notificationService.markAsRead(id, principal.getName());
            return ResponseEntity.ok(new ApiResponse(true, "Đã đánh dấu thông báo đã đọc"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/read-all")
    public ResponseEntity<?> markAllAsRead(Principal principal) {
        try {
            notificationService.markAllAsRead(principal.getName());
            return ResponseEntity.ok(new ApiResponse(true, "Đã đánh dấu tất cả thông báo đã đọc"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteNotification(Principal principal, @PathVariable Long id) {
        try {
            notificationService.deleteNotification(id, principal.getName());
            return ResponseEntity.ok(new ApiResponse(true, "Xóa thông báo thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}

