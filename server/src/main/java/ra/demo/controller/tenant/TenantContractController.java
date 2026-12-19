package ra.demo.controller.tenant;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.security.CustomUserDetails;
import ra.demo.service.tenant.TenantContractService;

@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class TenantContractController {

    private final TenantContractService tenantContractService;

    @GetMapping("/tenant")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<Page<ContractResponse>> getTenantContracts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(tenantContractService.getTenantContracts(userId, pageable));
    }

    public record Signature(String ink) {}

    @PutMapping("/tenant/{id}/confirm")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<ContractResponse> confirmContract(
            @RequestBody(required = false) Signature signature,
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        return ResponseEntity.ok(tenantContractService.confirmContract(userId, id, signature == null ? null : signature.ink()));
    }

    @PutMapping("/tenant/{id}/reject")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<ContractResponse> rejectContract(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        return ResponseEntity.ok(tenantContractService.rejectContract(userId, id, reason));
    }
}
