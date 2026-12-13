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

        return mapToResponse(invoice);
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

