package ra.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.service.ReportService;

import java.security.Principal;

@RestController
@RequestMapping("/api/reports")
@PreAuthorize("isAuthenticated()")
public class ReportController {

    @Autowired
    private ReportService reportService;

    public record Submission(String reason) {}

    @PostMapping("/room/{roomId}")
    public ResponseEntity<?> reportRoom(Principal principal, @PathVariable Long roomId,
            @RequestBody(required = false) Submission body, @RequestParam(required = false) String reason) {
        return ResponseEntity.ok(reportService.createReport(principal.getName(), roomId,
                body == null ? reason : body.reason()));
    }

    @GetMapping("/mine")
    public ResponseEntity<?> history(Principal principal, @RequestParam(defaultValue = "0") int page) {
        return ResponseEntity.ok(reportService.history(principal.getName(),
                org.springframework.data.domain.PageRequest.of(Math.max(page, 0), 10)));
    }
}
