package ra.demo.model.dto.response;

import lombok.Builder;
import lombok.Data;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.DepositCustodyStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class ContractResponse {
    private Long id;
    private Long roomId;
    private String roomName;
    private String roomAddress;
    
    private Long landlordId;
    private String landlordName;
    private String landlordPhone;

    private Long tenantId;
    private String tenantName;
    private String tenantPhone;
    private String tenantEmail;

    private LocalDate startDate;
    private LocalDate endDate;
    private Double depositAmount;
    private Double heldDepositAmount;
    private DepositCustodyStatus depositCustodyStatus;
    private Double settlementDeductionAmount;
    private Double settlementRefundAmount;
    private String settlementReason;
    private String settlementTenantNote;
    private LocalDateTime settlementProposedAt;
    private LocalDateTime depositReleasedAt;
    private Double monthlyRent;
    private boolean commercialFeesEnabled;
    private ContractStatus status;
    private String documentStyle;
    private String documentTitle;
    private String customTerms;
    private String landlordInk;
    private java.util.List<String> documentPages;
    private String tenantInk;
    private java.time.Instant landlordSignedAt;
    private java.time.Instant tenantSignedAt;
    private String notes;

    private String landlordDob;
    private String landlordHktt;
    private String landlordCmnd;
    private String landlordCmndDate;
    private String landlordCmndPlace;

    private String tenantDob;
    private String tenantHktt;
    private String tenantCmnd;
    private String tenantCmndDate;
    private String tenantCmndPlace;

    private String floorNumber;
    private String roomNumber;
    private String paymentMethod;
    private Double electricityPrice;
    private Double waterPrice;
    private Double internetPrice;
    private Double cleaningFee;
    private Integer headcount;
    private java.util.List<RoommateResponse> roommates;

    private Boolean reviewed;


    private LocalDateTime createdAt;
}
