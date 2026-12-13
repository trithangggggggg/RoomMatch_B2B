package ra.demo.controller.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.service.admin.AdminRentalRequestService;

import java.security.Principal;

@RestController
@RequestMapping("/api/rental-requests")
@PreAuthorize("hasRole('ADMIN')")
public class AdminRentalRequestController {

    @Autowired
    private AdminRentalRequestService adminRentalRequestService;

    @PutMapping("/{id}/admin-confirm-deposit")
    public ResponseEntity<?> adminConfirmDeposit(
            Principal principal,
            @PathVariable Long id) {
        try {
            RentalRequestResponse response = adminRentalRequestService.adminConfirmDeposit(principal.getName(), id);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
