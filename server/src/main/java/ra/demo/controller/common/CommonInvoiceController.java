package ra.demo.controller.common;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.service.common.CommonInvoiceService;

@RestController
@RequestMapping("/api/v1/invoices")
@RequiredArgsConstructor
public class CommonInvoiceController {

    private final CommonInvoiceService commonInvoiceService;

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'TENANT', 'ADMIN')")
    public ResponseEntity<InvoiceResponse> getInvoiceDetails(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(commonInvoiceService.getInvoiceDetails(id, authentication.getName()));
    }
}

