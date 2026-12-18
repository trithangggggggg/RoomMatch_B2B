package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import ra.demo.model.enums.HoldStage;
import java.time.Instant;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.ViewingFeedback;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RentalRequestResponse {
    private Long id;
    private HoldStage holdStage;
    private Instant stageDeadline;
    private Instant viewingAt;
    private Double depositAmount;
    private String paymentProofUrl;
    
    // Room info
    private RoomInfo room;
    
    // Request info
    private String message;
    private String preferredViewingTime;
    private RequestStatus status;
    private ViewingFeedback postViewingFeedback;
    private LocalDateTime landlordCancelledAt;
    private String rejectReason;
    private LocalDateTime createdAt;
    
    private String landlordName;
    private String landlordPhone;
    private String landlordEmail;

    // Tenant info
    private TenantInfo tenant;

    // Admin Bank & Deposit info
    private String adminBankName;
    private String adminBankId;
    private String adminBankAccountNumber;
    private String adminBankAccountName;
    private Double viewingDeposit;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TenantInfo {
        private Long id;
        private String fullName;
        private String phoneNumber;
        private String email;
        private String avatar;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LandlordInfo {
        private Long id;
        private String fullName;
        private String phoneNumber;
        private String email;
    }
    
    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoomInfo {
        private Long id;
        private String roomName;
        private String coverImageUrl;
        private Double price;
        private String address;
        private Double area;
        private Integer floorNumber;
        private String roomNumber;
        private LandlordInfo landlord;
    }
}
