package ra.demo.service.impl.common;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.entity.Invoice;
import ra.demo.model.entity.User;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.CommonInvoiceService;

@Service
@RequiredArgsConstructor
public class CommonInvoiceServiceImpl implements CommonInvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final UserRepository userRepository;
    private final ra.demo.service.common.IdentityService identities;

    @Override
    @Transactional(readOnly = true)
    public InvoiceResponse getInvoiceDetails(Long invoiceId, String userEmail) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        // Kiểm tra quyền truy cập: chỉ Landlord hoặc Tenant thuộc hợp đồng, hoặc Admin mới được xem
        User currentUser = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new CustomException("Không tìm thấy người dùng", 404));

        boolean isAdmin = currentUser.getRole() == UserRole.ADMIN;
        boolean isLandlord = invoice.getContract().getLandlord().getId().equals(currentUser.getId());
        boolean isTenant = invoice.getContract().getTenant().getId().equals(currentUser.getId());

        if (!isAdmin && !isLandlord && !isTenant) {
            throw new CustomException("Bạn không có quyền xem hóa đơn này", 403);
        }

        var response = mapToResponse(invoice);
        if (!identities.blockedRecipients(java.util.List.of(invoice.getContract().getLandlord())).isEmpty())
            response.blockRecipient();
        return response;
    }

    private final ra.demo.service.common.InvoiceMapper mapper;

    private InvoiceResponse mapToResponse(Invoice invoice) {
        return mapper.map(invoice);
    }
}
