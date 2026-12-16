package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.model.enums.PayoutStatus;
import java.time.Instant;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "invoices", indexes = {
        @Index(name = "ix_invoice_unlock", columnList = "payout_status, disbursement_unlock_at"),
        @Index(name = "ix_cashback_card", columnList = "cashback_card_hash, cashback_eligible_at"),
        @Index(name = "ix_cashback_contract", columnList = "contract_id, cashback_eligible_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Builder.Default private Boolean isFirstInvoice = false;
    @Builder.Default @Column(length=20) private String paymentRecipient = "LANDLORD";
    @Builder.Default private Double viewingDepositCredit = 0.0;
    @Builder.Default private Double platformCommissionRate = 0.0;
    @Builder.Default private Double platformCommissionAmount = 0.0;
    @Column(name = "tenant_cashback_amount", nullable = false, columnDefinition = "bigint default 0")
    private long tenantCashbackAmount;
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "cashback_card_hash", length = 64)
    private String cashbackCardHash;
    @Column(name = "cashback_eligible_at")
    private Instant cashbackEligibleAt;
    @Builder.Default private Double landlordPayoutAmount = 0.0;
    @Version
    @Column(nullable = false, columnDefinition = "bigint default 0")
    private long version;
    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "payout_status", length = 32)
    private PayoutStatus payoutStatus = PayoutStatus.NOT_APPLICABLE;
    @Column(name = "disbursement_unlock_at")
    private Instant disbursementUnlockAt;
    private Instant checkedInAt;
    private Instant disputedAt;
    private Instant slaDeadlineAt;
    @Column(length = 1000)
    private String disputeReason;
    @Column(length = 1000)
    private String settlementNote;
    private Boolean cancelledBeforeStart;
    private LocalDate falseClaimRestrictionThrough;
    private Double refundAmount;

    public double grossAmount() {
        return totalAmount + (viewingDepositCredit == null ? 0 : viewingDepositCredit);
    }

    // Keep the original discount on the receipt, even when a full refund reverses both fee and gift.
    public long effectiveCashback() {
        return status == InvoiceStatus.CANCELLED || Boolean.TRUE.equals(cancelledBeforeStart)
                || payoutStatus == PayoutStatus.REFUNDED ? 0 : tenantCashbackAmount;
    }

    public double getNetPlatformRevenue() {
        return (platformCommissionAmount == null ? 0 : platformCommissionAmount) - effectiveCashback();
    }

    private LocalDateTime payoutAt;
    private Long viewingRequestId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contract_id", nullable = false)
    private Contract contract;

    @Column(nullable = false)
    private Integer month;

    @Column(nullable = false)
    private Integer year;

    @Column(name = "electricity_index")
    private Double electricityIndex;

    @Column(name = "water_index")
    private Double waterIndex;

    @Column(name = "electricity_fee")
    private Double electricityFee;

    @Column(name = "water_fee")
    private Double waterFee;

    @Column(name = "internet_fee")
    private Double internetFee;

    @Column(name = "service_fee")
    private Double serviceFee;

    @Column(name = "deposit_fee")
    private Double depositFee;

    @Column(name = "additional_fee")
    private Double additionalFee;

    @Column(name = "room_fee", nullable = false)
    private Double roomFee;

    @Column(name = "total_amount", nullable = false)
    private Double totalAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvoiceStatus status;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "billing_start_date")
    private LocalDate billingStartDate;

    @Column(name = "billing_end_date")
    private LocalDate billingEndDate;

    @Column(name = "tenant_confirmed_at")
    private LocalDateTime tenantConfirmedAt;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
