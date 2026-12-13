package ra.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.entity.Report;
import ra.demo.service.ReportService;

import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
@PreAuthorize("isAuthenticated()")
public class ReportController {

    @Autowired
    private ReportService reportService;

    @PostMapping("/room/{roomId}")
    public ResponseEntity<?> reportRoom(
            Principal principal,
            @PathVariable Long roomId,
            @RequestParam("reason") String reason) {
        try {
            if (reason == null || reason.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(new ApiResponse(false, "Lý do báo cáo không được để trống"));
            }
            Report report = reportService.createReport(principal.getName(), roomId, reason);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("id", report.getId());
            response.put("roomId", report.getRoom() != null ? report.getRoom().getId() : roomId);
            response.put("reason", report.getReason());
            response.put("status", report.getStatus());
            response.put("createdAt", report.getCreatedAt());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}

