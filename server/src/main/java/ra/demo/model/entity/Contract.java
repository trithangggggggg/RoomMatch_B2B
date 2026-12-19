package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.DepositCustodyStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "contracts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Contract {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "landlord_id", nullable = false)
    private User landlord;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private User tenant;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "deposit_amount", nullable = false)
    private Double depositAmount;

    @Builder.Default
    @Column(name = "held_deposit_amount")
    private Double heldDepositAmount = 0.0;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "deposit_custody_status", length = 32)
    private DepositCustodyStatus depositCustodyStatus = DepositCustodyStatus.NOT_HELD;

    @Builder.Default
    @Column(name = "settlement_deduction_amount")
    private Double settlementDeductionAmount = 0.0;

    @Builder.Default
    @Column(name = "settlement_refund_amount")
    private Double settlementRefundAmount = 0.0;

    @Column(name = "settlement_reason", length = 1000)
    private String settlementReason;

    @Column(name = "settlement_tenant_note", length = 1000)
    private String settlementTenantNote;

    @Column(name = "settlement_proposed_at")
    private LocalDateTime settlementProposedAt;

    @Column(name = "deposit_released_at")
    private LocalDateTime depositReleasedAt;

    @Column(name = "monthly_rent", nullable = false)
    private Double monthlyRent;

    // Freeze the fee schedule offered to the owner, including for pre-rollout drafts.
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean commercialFeesEnabled;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length = 64)
    private String draftingIpHash;
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length = 64)
    private String draftingDeviceHash;
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length = 64)
    private String draftingOverlap;

    public void clearDraftSignals() {
        draftingIpHash = null;
        draftingDeviceHash = null;
        draftingOverlap = null;
    }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ContractStatus status;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(columnDefinition = "TEXT") private String adminNotes;
    private String signedLandlordPhone;
    private String signedTenantPhone;
    private String documentStyle;
    private String documentTitle;
    @Column(columnDefinition = "TEXT") private String customTerms;
    @Column(columnDefinition = "TEXT") private String landlordInk;
    @Column(columnDefinition = "TEXT") private String tenantInk;
    private java.time.Instant landlordSignedAt;
    private java.time.Instant tenantSignedAt;
    private String signedLandlordName;
    private String signedTenantName;
    @Column(columnDefinition = "TEXT") private String signedRoomAddress;

    @ElementCollection
    @CollectionTable(name = "contract_pages", joinColumns = @JoinColumn(name = "contract_id"))
    @OrderColumn(name = "page_number")
    @Column(name = "jpeg", columnDefinition = "TEXT", nullable = false)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<String> documentPages;

    // Landlord Snapshot Fields
    @Column(name = "landlord_dob")
    private String landlordDob;

    @Column(name = "landlord_hktt")
    private String landlordHktt;

    @Column(name = "landlord_cmnd")
    private String landlordCmnd;

    @Column(name = "landlord_cmnd_date")
    private String landlordCmndDate;

    @Column(name = "landlord_cmnd_place")
    private String landlordCmndPlace;

    // Tenant Snapshot Fields
    @Column(name = "tenant_dob")
    private String tenantDob;

    @Column(name = "tenant_hktt")
    private String tenantHktt;

    @Column(name = "tenant_cmnd")
    private String tenantCmnd;

    @Column(name = "tenant_cmnd_date")
    private String tenantCmndDate;

    @Column(name = "tenant_cmnd_place")
    private String tenantCmndPlace;

    // Additional Contract Specifics
    @Column(name = "floor_number")
    private String floorNumber;

    @Column(name = "room_number")
    private String roomNumber;

    @Column(name = "payment_method")
    private String paymentMethod;

    @Column(name = "electricity_price")
    private Double electricityPrice;

    @Column(name = "water_price")
    private Double waterPrice;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @OneToOne(mappedBy = "contract", cascade = CascadeType.ALL, orphanRemoval = true)
    private Review review;

    @OneToMany(mappedBy = "contract", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Roommate> roommates = new ArrayList<>();

    @OneToMany(mappedBy = "contract", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Invoice> invoices = new ArrayList<>();
}
