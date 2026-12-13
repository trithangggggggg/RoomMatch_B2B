package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConversationResponse {
    private Long id;
    private Long partnerId;
    private String partnerName;
    private String partnerAvatar;
    private String partnerRole;
    private Long roomId;
    private String roomName;
    private String lastMessage;
    private LocalDateTime updatedAt;
    private long unreadCount;
}
