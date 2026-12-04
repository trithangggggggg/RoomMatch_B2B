package ra.demo.controller.tenant;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.request.RentalRequestDto;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.service.tenant.TenantRentalRequestService;

import java.security.Principal;

@RestController
@RequestMapping("/api/rental-requests")
public class TenantRentalRequestController {

    @Autowired
    private TenantRentalRequestService tenantRentalRequestService;

    @PostMapping("/{roomId}")
    public ResponseEntity<?> createRentalRequest(
            Principal principal,
            @PathVariable Long roomId,
            @Valid @RequestBody RentalRequestDto dto) {
        try {
            RentalRequest request = tenantRentalRequestService.createRequest(principal.getName(), roomId, dto);
            return ResponseEntity.ok(request);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/my-requests")
    public ResponseEntity<?> getMyRequests(
            Principal principal,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<RentalRequestResponse> requests = tenantRentalRequestService.getMyRequests(principal.getName(), pageable);
            return ResponseEntity.ok(requests);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelRequest(
            Principal principal,
            @PathVariable Long id) {
        try {
            RentalRequest request = tenantRentalRequestService.cancelRequest(principal.getName(), id);
            return ResponseEntity.ok(request);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteRequest(
            Principal principal,
            @PathVariable Long id) {
        try {
            tenantRentalRequestService.deleteRequest(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa lịch hẹn thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/{id}/tenant-confirm-deposit")
    public ResponseEntity<?> tenantConfirmDeposit(
            Principal principal,
            @PathVariable Long id) {
        try {
            RentalRequestResponse response = tenantRentalRequestService.tenantConfirmDeposit(principal.getName(), id);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
