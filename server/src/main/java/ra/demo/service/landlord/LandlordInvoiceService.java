package ra.demo.service.landlord;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import ra.demo.model.dto.request.InvoiceRequest;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.enums.InvoiceStatus;

public interface LandlordInvoiceService {
    InvoiceResponse generateInvoice(Long landlordId, InvoiceRequest request);
    Page<InvoiceResponse> getLandlordInvoices(Long landlordId, Integer month, Integer year, InvoiceStatus status, Pageable pageable);
    InvoiceResponse updateInvoice(Long landlordId, Long invoiceId, InvoiceRequest request);
    void deleteInvoice(Long landlordId, Long invoiceId);
    void markAsPaid(Long landlordId, Long invoiceId);
    Object getRevenueStats(Long landlordId, Integer year);
}

