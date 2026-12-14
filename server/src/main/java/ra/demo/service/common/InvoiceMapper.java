package ra.demo.service.common;

import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.entity.*;
import org.springframework.beans.factory.annotation.Value;

@org.springframework.stereotype.Component
public class InvoiceMapper {
    @Value("${admin.bank-id:vcb}") private String bank;
    @Value("${admin.bank-account-number:}") private String account;
    @Value("${admin.bank-account-name:}") private String holder;

    public InvoiceResponse map(Invoice invoice) {
        User landlord = invoice.getContract().getLandlord();

        boolean platform = "PLATFORM".equals(invoice.getPaymentRecipient());
        return InvoiceResponse.builder()
                .adminBankId(platform ? bank : null)
                .adminBankAccountNumber(platform ? account : null)
                .adminBankAccountName(platform ? holder : null)
                .landlordName(landlord.getFullName())
                .isFirstInvoice(Boolean.TRUE.equals(invoice.getIsFirstInvoice()))
                .paymentRecipient(platform ? "PLATFORM" : "LANDLORD")
                .viewingDepositCredit(invoice.getViewingDepositCredit() == null ? 0 : invoice.getViewingDepositCredit())
                .platformCommissionRate(invoice.getPlatformCommissionRate() == null ? 0 : invoice.getPlatformCommissionRate())
                .platformCommissionAmount(invoice.getPlatformCommissionAmount() == null ? 0 : invoice.getPlatformCommissionAmount())
                .landlordPayoutAmount(invoice.getLandlordPayoutAmount() == null ? 0 : invoice.getLandlordPayoutAmount())
                .payoutStatus(platform ? invoice.getPayoutStatus() : "NOT_APPLICABLE")
                .payoutAt(invoice.getPayoutAt())
                .viewingRequestId(invoice.getViewingRequestId())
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

