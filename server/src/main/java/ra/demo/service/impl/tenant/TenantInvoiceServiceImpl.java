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
    private final ra.demo.repository.UserRepository users;
    private final NotificationService notificationService;
    private final ra.demo.service.common.IdentityService identities;

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> getTenantInvoices(Long tenantId, Pageable pageable) {
        return mapper.mapPage(invoiceRepository.findByContractTenantId(tenantId, pageable));
    }

    @Override
    @Transactional
    public void tenantConfirmPayment(Long tenantId, Long invoiceId) {
        Invoice invoice = invoiceRepository.findLockedById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        if (!invoice.getContract().getTenant().getId().equals(tenantId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        }

        if (invoice.getStatus() == InvoiceStatus.CANCELLED) {
            throw new CustomException("Hóa đơn đã hủy", 409);
        }
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw new CustomException("Hóa đơn này đã được thanh toán", 400);
        }

        if (invoice.getStatus() == InvoiceStatus.PENDING_CONFIRM) {
            throw new CustomException("Bạn đã báo chuyển khoản rồi, vui lòng chờ bên nhận xác nhận", 400);
        }

        if (!"PLATFORM".equals(invoice.getPaymentRecipient())) identities.requireRecipient(invoice.getContract().getLandlord());
        invoice.setStatus(InvoiceStatus.PENDING_CONFIRM);
        invoice.setTenantConfirmedAt(LocalDateTime.now());
        invoiceRepository.save(invoice);

        if ("PLATFORM".equals(invoice.getPaymentRecipient())) {
            users.findByRole(ra.demo.model.enums.UserRole.ADMIN).forEach(admin ->
                notificationService.sendNotification(admin, "Đối soát kỳ đầu", "Khách báo đã chuyển RMHD" + invoiceId, "/admin/wallet"));
            return;
        }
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

    private final ra.demo.service.common.InvoiceMapper mapper;

}
