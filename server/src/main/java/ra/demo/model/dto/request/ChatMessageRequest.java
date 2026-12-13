package ra.demo.model.dto.request;

import lombok.Data;
import ra.demo.model.enums.MessageType;

@Data
public class ChatMessageRequest {
    private Long receiverId; // Bắt buộc
    private Long roomId; // Có thể null
    private String content;
    private MessageType type = MessageType.TEXT;
    private Long attachmentId; // Ví dụ: ID của hóa đơn
    private Long conversationId;
}
