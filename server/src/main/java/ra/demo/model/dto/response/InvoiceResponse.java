package ra.demo.model.dto.response;

import lombok.Builder;
import lombok.Data;
import ra.demo.model.enums.InvoiceStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class InvoiceResponse {
    private Long id;
    private Boolean isFirstInvoice;
    private String paymentRecipient;
    private Double viewingDepositCredit;
    private Double platformCommissionRate;
    private Double platformCommissionAmount;
    private long tenantCashbackAmount;
    private double netPlatformRevenue;
    private Double landlordPayoutAmount;
    private String payoutStatus;
    private boolean payoutBlocked;

    public void blockRecipient() {
        payoutBlocked = true;
        landlordBankName = null;
        landlordBankAccount = null;
        landlordBankAccountName = null;
    }
    private long version;
    private boolean sentToChat;
    private java.time.LocalDate contractStartDate;
    private java.time.Instant disbursementUnlockAt;
    private java.time.Instant checkedInAt;
    private java.time.Instant disputedAt;
    private java.time.Instant slaDeadlineAt;
    private String disputeReason;
    private String settlementNote;
    private boolean earlyPaymentWarning;
    private boolean canRefundBeforeStart;
    private boolean cancelledBeforeStart;
    private Double refundAmount;
    private LocalDateTime payoutAt;
    private Long viewingRequestId;
    private String adminBankId, adminBankAccountNumber, adminBankAccountName, landlordName;
    
    private Long contractId;
    private Long roomId;
    private String roomName;
    private String roomAddress;
    private String roomNumber;

    private Long tenantId;
    private String tenantName;

    private Integer month;
    private Integer year;

    private Double electricityIndex;
    private Double waterIndex;

    private Double electricityFee;
    private Double waterFee;
    private Double internetFee;
    private Double serviceFee;
    private Double roomFee;
    private Double depositFee;
    private Double additionalFee;

    private Double totalAmount;

    private InvoiceStatus status;
    private LocalDate dueDate;

    private LocalDate billingStartDate;
    private LocalDate billingEndDate;

    private LocalDateTime tenantConfirmedAt;
    private LocalDateTime paidAt;

    private String landlordBankName;
    private String landlordBankAccount;
    private String landlordBankAccountName;

    private LocalDateTime createdAt;
}
