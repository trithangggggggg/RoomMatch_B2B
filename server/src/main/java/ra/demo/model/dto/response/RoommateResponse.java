package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import ra.demo.model.entity.Roommate;
import ra.demo.util.IdentityCardMask;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoommateResponse {
    private Long id;
    private Long contractId;
    private String fullName;
    private String dob;
    private String cmnd;
    private String phoneNumber;
    private LocalDateTime createdAt;

    public static RoommateResponse from(Roommate roommate, boolean landlordView) {
        return RoommateResponse.builder()
                .id(roommate.getId())
                .contractId(roommate.getContract().getId())
                .fullName(roommate.getFullName())
                .dob(roommate.getDob())
                .cmnd(landlordView ? IdentityCardMask.forDisplay(roommate.getCmnd()) : roommate.getCmnd())
                .phoneNumber(roommate.getPhoneNumber())
                .createdAt(roommate.getCreatedAt())
                .build();
    }
}
