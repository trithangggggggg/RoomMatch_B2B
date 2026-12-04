package ra.demo.service.common;

import ra.demo.model.dto.request.ChatMessageRequest;
import ra.demo.model.dto.response.ChatMessageResponse;
import ra.demo.model.dto.response.ConversationResponse;

import java.util.List;

public interface ChatService {
    List<ConversationResponse> getUserConversations(String email);
    List<ChatMessageResponse> getConversationMessages(String email, Long conversationId);
    ChatMessageResponse sendMessage(String email, ChatMessageRequest request);
    void markAsRead(String email, Long conversationId);
    ConversationResponse getOrCreateConversation(String email, Long partnerId, Long roomId);
    void deleteConversation(String email, Long conversationId);
}

