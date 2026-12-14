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
    private Double landlordPayoutAmount;
    private String payoutStatus;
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
