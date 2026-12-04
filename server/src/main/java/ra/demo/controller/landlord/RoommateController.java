package ra.demo.controller.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.request.RoommateRequest;
import ra.demo.model.dto.response.RoommateResponse;
import ra.demo.security.CustomUserDetails;
import ra.demo.service.landlord.RoommateService;
import ra.demo.util.SecurityUtils;

import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/v1/roommates")
@RequiredArgsConstructor
public class RoommateController {

    private final RoommateService roommateService;

    @PostMapping("/contract/{contractId}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'TENANT')")
    public ResponseEntity<RoommateResponse> addRoommate(
            @PathVariable Long contractId,
            @Valid @RequestBody RoommateRequest request) {
        CustomUserDetails user = SecurityUtils.getCurrentUser();
        return ResponseEntity.ok(roommateService.addRoommate(user.getUser().getId(), contractId, request));
    }

    @GetMapping("/contract/{contractId}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'TENANT')")
    public ResponseEntity<List<RoommateResponse>> getRoommatesByContract(@PathVariable Long contractId) {
        CustomUserDetails user = SecurityUtils.getCurrentUser();
        return ResponseEntity.ok(roommateService.getRoommatesByContract(user.getUser().getId(), contractId));
    }

    @DeleteMapping("/{roommateId}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'TENANT')")
    public ResponseEntity<Void> removeRoommate(@PathVariable Long roommateId) {
        CustomUserDetails user = SecurityUtils.getCurrentUser();
        roommateService.removeRoommate(user.getUser().getId(), roommateId);
        return ResponseEntity.noContent().build();
    }
}
