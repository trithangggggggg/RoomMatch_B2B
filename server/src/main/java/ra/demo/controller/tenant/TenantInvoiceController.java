package ra.demo.controller.tenant;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.security.CustomUserDetails;
import ra.demo.service.tenant.TenantInvoiceService;
import ra.demo.util.SecurityUtils;

@RestController
@RequestMapping("/api/v1/invoices")
@RequiredArgsConstructor
public class TenantInvoiceController {

    private final TenantInvoiceService tenantInvoiceService;
    private final ra.demo.service.admin.SettlementService settlement;

    public record Dispute(String reason) {}

    @PutMapping("/{id}/check-in")
    @PreAuthorize("hasRole('TENANT')")
    public void checkIn(@PathVariable Long id) {
        settlement.checkIn(SecurityUtils.getCurrentUser().getUser().getId(), id);
    }

    @PutMapping("/{id}/dispute")
    @PreAuthorize("hasRole('TENANT')")
    public void dispute(@PathVariable Long id, @RequestBody Dispute body) {
        settlement.dispute(SecurityUtils.getCurrentUser().getUser().getId(), id, body.reason());
    }

    @GetMapping("/tenant")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<Page<InvoiceResponse>> getTenantInvoices(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        CustomUserDetails user = SecurityUtils.getCurrentUser();
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(tenantInvoiceService.getTenantInvoices(user.getUser().getId(), pageable));
    }

    @PutMapping("/{id}/tenant-confirm")
    @PreAuthorize("hasRole('TENANT')")
    public ResponseEntity<Void> tenantConfirmPayment(@PathVariable Long id) {
        CustomUserDetails user = SecurityUtils.getCurrentUser();
        tenantInvoiceService.tenantConfirmPayment(user.getUser().getId(), id);
        return ResponseEntity.noContent().build();
    }
}
