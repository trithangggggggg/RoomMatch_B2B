package ra.demo.service.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import ra.demo.model.entity.Notification;
import ra.demo.model.entity.User;
import ra.demo.repository.NotificationRepository;
import ra.demo.repository.UserRepository;

import java.util.List;

@Service
public class NotificationService {

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired(required = false)
    private SimpMessagingTemplate messagingTemplate;

    @Transactional
    public void sendNotification(User user, String title, String content) {
        sendNotification(user, title, content, null);
    }

    @Transactional
    public void sendNotification(User user, String title, String content, String link) {
        Notification notification = Notification.builder()
                .user(user)
                .title(title)
                .content(content)
                .link(link)
                .isRead(false)
                .build();
        Notification saved = notificationRepository.save(notification);

        if (messagingTemplate == null || user.getEmail() == null) return;
        String recipient = user.getEmail();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {
                try {
                    messagingTemplate.convertAndSendToUser(recipient, "/queue/notifications", saved);
                } catch (RuntimeException ignored) {
                    // The durable notification is available when the client reconnects.
                }
            }
        });
    }

    public List<Notification> getNotificationsForUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return notificationRepository.findAllByUserOrderByCreatedAtDesc(user);
    }

    @Transactional
    public void markAsRead(Long id, String email) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Notification not found"));
        if (!notification.getUser().getEmail().equals(email)) {
            throw new RuntimeException("Unauthorized");
        }
        notification.setIsRead(true);
        notificationRepository.save(notification);
    }

    @Transactional
    public void markAllAsRead(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        List<Notification> notifications = notificationRepository.findAllByUserOrderByCreatedAtDesc(user);
        for (Notification noti : notifications) {
            if (!noti.getIsRead()) {
                noti.setIsRead(true);
            }
        }
        notificationRepository.saveAll(notifications);
    }

    @Transactional
    public void deleteNotification(Long id, String email) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Notification not found"));
        if (!notification.getUser().getEmail().equals(email)) {
            throw new RuntimeException("Unauthorized");
        }
        notificationRepository.delete(notification);
    }
}
