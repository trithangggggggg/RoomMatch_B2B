package ra.demo.service.common;

import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.entity.*;
import org.springframework.beans.factory.annotation.Value;

@org.springframework.stereotype.Component
public class InvoiceMapper {
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private PlatformBankService platformBankService;
    @org.springframework.beans.factory.annotation.Autowired
    private IdentityService identities;

    public org.springframework.data.domain.Page<InvoiceResponse> mapPage(org.springframework.data.domain.Page<Invoice> page) {
        var blocked = identities.blockedRecipients(page.getContent().stream().map(i -> i.getContract().getLandlord()).toList());
        return page.map(invoice -> {
            var result = map(invoice);
            if (blocked.contains(invoice.getContract().getLandlord().getId())) result.blockRecipient();
            return result;
        });
    }

    @Value("${admin.bank-id:vcb}") private String bank;
    @Value("${admin.bank-account-number:}") private String account;
    @Value("${admin.bank-account-name:}") private String holder;

    public InvoiceResponse map(Invoice invoice) {
        User landlord = invoice.getContract().getLandlord();

        boolean platform = "PLATFORM".equals(invoice.getPaymentRecipient());
        var start = invoice.getContract().getStartDate();
        var today = java.time.LocalDate.now(PaymentTerms.ZONE);
        PlatformBankService.BankInfo info = (platform && platformBankService != null)
                ? platformBankService.getBankInfo()
                : new PlatformBankService.BankInfo("", bank, account, holder);
        return InvoiceResponse.builder()
                .adminBankId(platform ? info.bankId() : null)
                .adminBankAccountNumber(platform ? info.accountNumber() : null)
                .adminBankAccountName(platform ? info.accountName() : null)
                .landlordName(landlord.getFullName())
                .isFirstInvoice(Boolean.TRUE.equals(invoice.getIsFirstInvoice()))
                .paymentRecipient(platform ? "PLATFORM" : "LANDLORD")
                .viewingDepositCredit(invoice.getViewingDepositCredit() == null ? 0 : invoice.getViewingDepositCredit())
                .platformCommissionRate(invoice.getPlatformCommissionRate() == null ? 0 : invoice.getPlatformCommissionRate())
                .platformCommissionAmount(invoice.getPlatformCommissionAmount() == null ? 0 : invoice.getPlatformCommissionAmount())
                .tenantCashbackAmount(invoice.getTenantCashbackAmount())
                .netPlatformRevenue(invoice.getNetPlatformRevenue())
                .landlordPayoutAmount(invoice.getLandlordPayoutAmount() == null ? 0 : invoice.getLandlordPayoutAmount())
                .payoutStatus(platform && invoice.getPayoutStatus() != null ? invoice.getPayoutStatus().name() : "NOT_APPLICABLE")
                .version(invoice.getVersion())
                .contractStartDate(start)
                .disbursementUnlockAt(invoice.getDisbursementUnlockAt())
                .checkedInAt(invoice.getCheckedInAt())
                .disputedAt(invoice.getDisputedAt())
                .slaDeadlineAt(invoice.getSlaDeadlineAt())
                .disputeReason(invoice.getDisputeReason())
                .settlementNote(invoice.getSettlementNote())
                .refundAmount(invoice.getRefundAmount())
                .cancelledBeforeStart(Boolean.TRUE.equals(invoice.getCancelledBeforeStart()))
                .canRefundBeforeStart(platform && start != null && start.isAfter(today)
                        && invoice.getPayoutStatus() != null && invoice.getPayoutStatus().held())
                .earlyPaymentWarning(platform && start != null && start.isAfter(today.plusDays(14)))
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

