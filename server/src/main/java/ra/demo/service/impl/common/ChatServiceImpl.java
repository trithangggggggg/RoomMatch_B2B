package ra.demo.service.impl.common;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.ChatMessageRequest;
import ra.demo.model.dto.response.ChatMessageResponse;
import ra.demo.model.dto.response.ConversationResponse;
import ra.demo.model.entity.ChatMessage;
import ra.demo.model.entity.Conversation;
import ra.demo.model.entity.Invoice;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.MessageType;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ChatMessageRepository;
import ra.demo.repository.ConversationRepository;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.ChatService;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatServiceImpl implements ChatService {

    private final ConversationRepository conversationRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final RoomRepository roomRepository;
    private final InvoiceRepository invoiceRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Override
    public List<ConversationResponse> getUserConversations(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        return conversationRepository.findAllByUserIdOrderByUpdatedAtDesc(user.getId()).stream()
                .map(c -> mapToConversationResponse(c, user.getId()))
                .collect(Collectors.toList());
    }

    @Override
    public List<ChatMessageResponse> getConversationMessages(String email, Long conversationId) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new RuntimeException("Conversation not found"));

        if (!conversation.getTenant().getId().equals(user.getId()) && !conversation.getLandlord().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }

        return chatMessageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId).stream()
                .map(this::mapToChatMessageResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ChatMessageResponse sendMessage(String email, ChatMessageRequest request) {
        User sender = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        User receiver = userRepository.findById(request.getReceiverId()).orElseThrow(() -> new RuntimeException("Receiver not found"));

        User tenant;
        User landlord;
        if (sender.getRole() == UserRole.LANDLORD) {
            landlord = sender;
            tenant = receiver;
        } else if (receiver.getRole() == UserRole.LANDLORD) {
            landlord = receiver;
            tenant = sender;
        } else {
            // Default fallback
            tenant = sender;
            landlord = receiver;
        }

        Room room = null;
        if (request.getRoomId() != null) {
            room = roomRepository.findById(request.getRoomId()).orElse(null);
        }

        // Find existing conversation — require conversationId explicitly
        Conversation conversation = null;
        if (request.getConversationId() != null) {
            conversation = conversationRepository.findById(request.getConversationId()).orElse(null);
        }

        if (conversation == null) {
            throw new RuntimeException("conversationId is required. Please start a conversation first via /chat/conversations/start");
        }

        boolean isParticipantPair =
                (conversation.getTenant().getId().equals(sender.getId()) && conversation.getLandlord().getId().equals(receiver.getId())) ||
                (conversation.getLandlord().getId().equals(sender.getId()) && conversation.getTenant().getId().equals(receiver.getId()));
        if (!isParticipantPair) {
            throw new RuntimeException("Bạn không có quyền gửi tin nhắn vào cuộc trò chuyện này");
        }

        MessageType messageType = request.getType() != null ? request.getType() : MessageType.TEXT;
        if (messageType == MessageType.INVOICE) {
            if (request.getAttachmentId() == null) {
                throw new RuntimeException("Thiếu mã hóa đơn đính kèm");
            }
            Invoice invoice = invoiceRepository.findById(request.getAttachmentId())
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy hóa đơn đính kèm"));
            boolean isInvoiceParty = invoice.getContract().getLandlord().getId().equals(sender.getId())
                    || invoice.getContract().getTenant().getId().equals(sender.getId());
            if (!isInvoiceParty) {
                throw new RuntimeException("Bạn không có quyền gửi hóa đơn này");
            }
        }

        // Create message
        ChatMessage message = ChatMessage.builder()
                .conversation(conversation)
                .sender(sender)
                .content(request.getContent())
                .type(messageType)
                .attachmentId(request.getAttachmentId())
                .isRead(false)
                .build();
        message = chatMessageRepository.save(message);

        // Update conversation
        conversation.setLastMessage(messageType == MessageType.INVOICE ? "[Hóa đơn]" : request.getContent());
        conversationRepository.save(conversation);

        ChatMessageResponse response = mapToChatMessageResponse(message);

        // Send via WebSocket to receiver
        messagingTemplate.convertAndSendToUser(
                receiver.getEmail(),
                "/queue/messages",
                response
        );

        return response;
    }

    @Override
    @Transactional
    public void markAsRead(String email, Long conversationId) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy cuộc trò chuyện"));
        if (!conversation.getTenant().getId().equals(user.getId()) &&
            !conversation.getLandlord().getId().equals(user.getId())) {
            throw new RuntimeException("Bạn không có quyền cập nhật cuộc trò chuyện này");
        }
        chatMessageRepository.markMessagesAsRead(conversationId, user.getId());
    }

    @Override
    @Transactional
    public ConversationResponse getOrCreateConversation(String email, Long partnerId, Long roomId) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        User partner = userRepository.findById(partnerId).orElseThrow(() -> new RuntimeException("Partner not found"));

        User tenant;
        User landlord;
        if (user.getRole() == UserRole.LANDLORD) {
            landlord = user;
            tenant = partner;
        } else if (partner.getRole() == UserRole.LANDLORD) {
            landlord = partner;
            tenant = user;
        } else {
            tenant = user;
            landlord = partner;
        }

        Conversation conversation = null;

        if (roomId != null) {
            // Khi có roomId: tìm chính xác theo room, KHÔNG fallback sang conversation của phòng khác
            conversation = conversationRepository.findByTenantAndLandlordAndRoom(tenant.getId(), landlord.getId(), roomId).orElse(null);
            if (conversation == null) {
                // Tạo mới luôn, không fallback findConversationsBetweenUsers
                Room room = roomRepository.findById(roomId).orElse(null);
                conversation = Conversation.builder()
                        .tenant(tenant)
                        .landlord(landlord)
                        .room(room)
                        .build();
                conversation = conversationRepository.save(conversation);
            }
        } else {
            // Khi không có roomId: chỉ tìm conversation chung chung (room == null)
            List<Conversation> existing = conversationRepository.findConversationsBetweenUsers(user.getId(), partner.getId());
            conversation = existing.stream()
                    .filter(c -> c.getRoom() == null)
                    .findFirst()
                    .orElse(null);
            if (conversation == null) {
                conversation = Conversation.builder()
                        .tenant(tenant)
                        .landlord(landlord)
                        .build();
                conversation = conversationRepository.save(conversation);
            }
        }

        // Restore conversation if previously soft-deleted
        conversation.setDeletedByTenant(false);
        conversation.setDeletedByLandlord(false);
        conversation = conversationRepository.save(conversation);
        return mapToConversationResponse(conversation, user.getId());
    }

    @Override
    @Transactional
    public void deleteConversation(String email, Long conversationId) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new RuntimeException("Conversation not found"));

        // Kiểm tra quyền: chỉ tenant hoặc landlord trong conversation mới được xóa
        if (!conversation.getTenant().getId().equals(user.getId()) && !conversation.getLandlord().getId().equals(user.getId())) {
            throw new RuntimeException("Access denied");
        }

        // Soft-delete theo từng phía để không làm mất lịch sử tin nhắn/hóa đơn của đối phương
        if (conversation.getTenant().getId().equals(user.getId())) {
            conversation.setDeletedByTenant(true);
        } else {
            conversation.setDeletedByLandlord(true);
        }

        if (Boolean.TRUE.equals(conversation.getDeletedByTenant()) && Boolean.TRUE.equals(conversation.getDeletedByLandlord())) {
            conversationRepository.delete(conversation);
        } else {
            conversationRepository.save(conversation);
        }
    }

    private ConversationResponse mapToConversationResponse(Conversation c, Long currentUserId) {
        User partner = c.getTenant().getId().equals(currentUserId) ? c.getLandlord() : c.getTenant();
        long unreadCount = chatMessageRepository.countUnreadMessages(c.getId(), currentUserId);

        return ConversationResponse.builder()
                .id(c.getId())
                .partnerId(partner.getId())
                .partnerName(partner.getFullName())
                .partnerAvatar(partner.getAvatar())
                .partnerRole(partner.getRole().name())
                .roomId(c.getRoom() != null ? c.getRoom().getId() : null)
                .roomName(c.getRoom() != null ? c.getRoom().getRoomName() : null)
                .lastMessage(c.getLastMessage())
                .updatedAt(c.getUpdatedAt())
                .unreadCount(unreadCount)
                .build();
    }

    private ChatMessageResponse mapToChatMessageResponse(ChatMessage m) {
        return ChatMessageResponse.builder()
                .id(m.getId())
                .conversationId(m.getConversation().getId())
                .senderId(m.getSender().getId())
                .senderName(m.getSender().getFullName())
                .senderAvatar(m.getSender().getAvatar())
                .content(m.getContent())
                .type(m.getType())
                .attachmentId(m.getAttachmentId())
                .isRead(m.isRead())
                .createdAt(m.getCreatedAt())
                .build();
    }
}
