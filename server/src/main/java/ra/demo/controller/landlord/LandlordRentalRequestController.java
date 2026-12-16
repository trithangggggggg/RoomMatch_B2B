package ra.demo.controller.landlord;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import ra.demo.model.enums.RequestStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.service.landlord.LandlordRentalRequestService;

import java.security.Principal;

@RestController
@RequestMapping("/api/rental-requests")
@PreAuthorize("hasAnyRole('LANDLORD', 'ADMIN')")
public class LandlordRentalRequestController {

    @Autowired
    private LandlordRentalRequestService landlordRentalRequestService;

    @PutMapping("/{id}/cancel-paid-viewing")
    @PreAuthorize("hasRole('LANDLORD')")
    public void cancelPaidViewing(Principal actor, @PathVariable Long id) {
        landlordRentalRequestService.cancelPaidViewing(actor.getName(), id);
    }

    @GetMapping("/landlord")
    public ResponseEntity<?> getLandlordRequests(
            Principal principal,
            @RequestParam(value = "status", required = false) RequestStatus status,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<RentalRequestResponse> requests = landlordRentalRequestService.getLandlordRequests(principal.getName(), status, pageable);
            return ResponseEntity.ok(requests);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateRequestStatus(
            Principal principal,
            @PathVariable Long id,
            @RequestParam("status") String status,
            @RequestParam(value = "rejectReason", required = false) String rejectReason) {
        try {
            RentalRequestResponse request = landlordRentalRequestService.updateRequestStatus(principal.getName(), id, status, rejectReason);
            return ResponseEntity.ok(request);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
