package ra.demo.service.impl.tenant;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.entity.Invoice;
import ra.demo.model.entity.User;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.repository.InvoiceRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.tenant.TenantInvoiceService;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class TenantInvoiceServiceImpl implements TenantInvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> getTenantInvoices(Long tenantId, Pageable pageable) {
        return invoiceRepository.findByContractTenantId(tenantId, pageable).map(this::mapToResponse);
    }

    @Override
    @Transactional
    public void tenantConfirmPayment(Long tenantId, Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        if (!invoice.getContract().getTenant().getId().equals(tenantId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        }

        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw new CustomException("Hóa đơn này đã được thanh toán", 400);
        }

        if (invoice.getStatus() == InvoiceStatus.PENDING_CONFIRM) {
            throw new CustomException("Bạn đã báo chuyển khoản rồi, vui lòng chờ chủ trọ xác nhận", 400);
        }

        invoice.setStatus(InvoiceStatus.PENDING_CONFIRM);
        invoice.setTenantConfirmedAt(LocalDateTime.now());
        invoiceRepository.save(invoice);

        User landlord = invoice.getContract().getLandlord();
        String tenantName = invoice.getContract().getTenant().getFullName();
        String roomName = invoice.getContract().getRoom().getRoomName();

        notificationService.sendNotification(
                landlord,
                "Khách thuê báo đã chuyển khoản",
                "Khách " + tenantName + " báo đã chuyển khoản tiền phòng " + roomName + " (Tháng " + invoice.getMonth() + "/" + invoice.getYear() + "). Vui lòng kiểm tra tài khoản ngân hàng và xác nhận.",
                "/landlord/invoices"
        );
    }

    private InvoiceResponse mapToResponse(Invoice invoice) {
        User landlord = invoice.getContract().getLandlord();

        return InvoiceResponse.builder()
                .id(invoice.getId())
                .contractId(invoice.getContract().getId())
                .roomId(invoice.getContract().getRoom().getId())
                .roomName(invoice.getContract().getRoom().getRoomName())
                .roomAddress(invoice.getContract().getRoom().getAddress())
                .roomNumber(invoice.getContract().getRoomNumber())
                .tenantId(invoice.getContract().getTenant().getId())
                .tenantName(invoice.getContract().getTenant().getFullName())
                .month(invoice.getMonth())
                .year(invoice.getYear())
                .electricityIndex(invoice.getElectricityIndex())
                .waterIndex(invoice.getWaterIndex())
                .electricityFee(invoice.getElectricityFee())
                .waterFee(invoice.getWaterFee())
                .internetFee(invoice.getInternetFee())
                .serviceFee(invoice.getServiceFee())
                .depositFee(invoice.getDepositFee())
                .additionalFee(invoice.getAdditionalFee())
                .roomFee(invoice.getRoomFee())
                .totalAmount(invoice.getTotalAmount())
                .status(invoice.getStatus())
                .dueDate(invoice.getDueDate())
                .billingStartDate(invoice.getBillingStartDate())
                .billingEndDate(invoice.getBillingEndDate())
                .tenantConfirmedAt(invoice.getTenantConfirmedAt())
                .paidAt(invoice.getPaidAt())
                .landlordBankName(landlord.getBankName())
                .landlordBankAccount(landlord.getBankAccountNumber())
                .landlordBankAccountName(landlord.getBankAccountName())
                .createdAt(invoice.getCreatedAt())
                .build();
    }
}
