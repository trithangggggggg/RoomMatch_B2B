package ra.demo.service.admin;

import java.time.LocalDateTime;
import java.time.ZoneId;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.*;

@Service
@RequiredArgsConstructor
public class SettlementService {
    private final InvoiceRepository invoices;
    private final RentalRequestRepository requests;
    private final NotificationService notifications;
    private final AuditLogService audit;

    private Invoice platform(Long id) {
        Invoice invoice = invoices.findLockedById(id).orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn",404));
        if (!"PLATFORM".equals(invoice.getPaymentRecipient()) || !Boolean.TRUE.equals(invoice.getIsFirstInvoice()))
            throw new CustomException("Hóa đơn không thu qua Sàn",409);
        return invoice;
    }

    @Transactional
    public void confirm(String actor, Long id, Double transferred) {
        Invoice invoice = platform(id);
        if (invoice.getStatus() == InvoiceStatus.PAID || transferred != null && transferred < invoice.getTotalAmount()) return;
        Contract contract = invoice.getContract();
        if (invoice.getViewingRequestId() != null) {
            RentalRequest request = requests.findLockedById(invoice.getViewingRequestId()).orElseThrow();
            if (request.getStatus() != RequestStatus.DEPOSIT_CONFIRMED
                    || !request.getTenant().getId().equals(contract.getTenant().getId())
                    || !request.getRoom().getId().equals(contract.getRoom().getId()))
                throw new CustomException("Cọc không khớp hợp đồng",409);
            request.setStatus(RequestStatus.DISBURSED);
        }
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")));
        audit.record(actor, "PLATFORM_PAYMENT", "Invoice", id, "RMHD" + id);
        String text = "Sàn đã nhận thanh toán kỳ đầu RMHD" + id;
        notifications.sendNotification(contract.getTenant(), "Đã thanh toán", text, "/tenant/invoices");
        notifications.sendNotification(contract.getLandlord(), "Chờ giải ngân", text, "/landlord/invoices");
    }

    @Transactional
    public void disburse(String actor, Long id) {
        Invoice invoice = platform(id);
        if (invoice.getStatus() != InvoiceStatus.PAID || !"PENDING".equals(invoice.getPayoutStatus()))
            throw new CustomException("Chỉ giải ngân hóa đơn đã thu và đang chờ giải ngân",409);
        invoice.setPayoutStatus("DISBURSED");
        invoice.setPayoutAt(LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")));
        audit.record(actor, "DISBURSE_LANDLORD", "Invoice", id, invoice.getLandlordPayoutAmount() + " VND");
        notifications.sendNotification(invoice.getContract().getLandlord(), "Đã giải ngân",
                "Sàn đã chuyển tiền kỳ đầu RMHD" + id, "/landlord/invoices");
    }
}
