package ra.demo.service.common;

import ra.demo.model.dto.response.InvoiceResponse;

public interface CommonInvoiceService {
    InvoiceResponse getInvoiceDetails(Long invoiceId, String userEmail);
}

