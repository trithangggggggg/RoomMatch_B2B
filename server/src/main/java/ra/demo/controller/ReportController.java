package ra.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.entity.Report;
import ra.demo.service.ReportService;

import java.security.Principal;

@RestController
@RequestMapping("/api/reports")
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
            return ResponseEntity.ok(report);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}

