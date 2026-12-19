package ra.demo.controller.common;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.request.ChatMessageRequest;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.service.common.ChatService;

import java.security.Principal;

@RestController
@Slf4j
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    // WebSocket Endpoint: Send message
    @MessageMapping("/chat.sendMessage")
    public void sendMessage(@Payload ChatMessageRequest request, Principal principal) {
        if (principal != null) {
            chatService.sendMessage(principal.getName(), request);
        }
    }

    // REST Endpoints
    @GetMapping("/api/chat/conversations")
    public ResponseEntity<?> getConversations(Authentication authentication) {
        try {
            return ResponseEntity.ok(chatService.getUserConversations(authentication.getName()));
        } catch (Exception e) {
            log.error("Error getting conversations", e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/api/chat/conversations/{id}/messages")
    public ResponseEntity<?> getMessages(@PathVariable Long id, Authentication authentication) {
        try {
            return ResponseEntity.ok(chatService.getConversationMessages(authentication.getName(), id));
        } catch (Exception e) {
            log.error("Error getting messages for conversation {}", id, e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/api/chat/conversations/{id}/read")
    public ResponseEntity<?> markAsRead(@PathVariable Long id, Authentication authentication) {
        try {
            chatService.markAsRead(authentication.getName(), id);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            log.error("Error marking conversation {} as read", id, e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
    
    @PostMapping("/api/chat/send-invoice")
    public ResponseEntity<?> sendInvoice(@RequestBody ChatMessageRequest request, Authentication authentication) {
        try {
            return ResponseEntity.ok(chatService.sendMessage(authentication.getName(), request));
        } catch (ra.demo.exception.CustomException e) {
            return ResponseEntity.status(e.getStatus()).body(new ApiResponse(false, e.getMessage()));
        } catch (Exception e) {
            log.error("Error sending invoice message", e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PostMapping("/api/chat/conversations/start")
    public ResponseEntity<?> startConversation(@RequestBody ChatMessageRequest request, Authentication authentication) {
        try {
            return ResponseEntity.ok(chatService.getOrCreateConversation(authentication.getName(), request.getReceiverId(), request.getRoomId()));
        } catch (Exception e) {
            log.error("Error starting conversation", e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/api/chat/conversations/{id}")
    public ResponseEntity<?> deleteConversation(@PathVariable Long id, Authentication authentication) {
        try {
            chatService.deleteConversation(authentication.getName(), id);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            log.error("Error deleting conversation {}", id, e);
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
