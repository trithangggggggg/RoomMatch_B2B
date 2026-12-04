package ra.demo.service.tenant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.response.InvoiceResponse;

public interface TenantInvoiceService {
    Page<InvoiceResponse> getTenantInvoices(Long tenantId, Pageable pageable);
    void tenantConfirmPayment(Long tenantId, Long invoiceId);
}
