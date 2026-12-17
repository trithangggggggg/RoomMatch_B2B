package ra.demo.service;

import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;
import ra.demo.model.dto.request.RentalRequestDto;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.NotificationService;
import ra.demo.service.landlord.LandlordRentalRequestService;
import ra.demo.service.tenant.TenantRentalRequestService;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
class ViewingConcurrencyTest {
    @Autowired UserRepository users;
    @Autowired RoomRepository rooms;
    @Autowired RentalRequestRepository requests;
    @Autowired TenantRentalRequestService tenants;
    @Autowired LandlordRentalRequestService landlords;
    @Autowired NotificationService notifications;
    @Autowired TransactionTemplate transactions;
    @MockitoSpyBean SimpMessagingTemplate messaging;

    private User account(String phone, UserRole role) {
        return users.save(User.builder().fullName("Viewing Test").email(phone + "@example.com")
                .phoneNumber(phone).password("unused").role(role).status(UserStatus.ACTIVE).build());
    }

    private void race(Runnable first, Runnable second, String expectedRejection) throws Exception {
        CyclicBarrier start = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = java.util.stream.Stream.of(first, second).map(operation -> pool.submit(() -> {
                start.await(10, TimeUnit.SECONDS);
                try {
                    operation.run();
                    return 1;
                } catch (RuntimeException rejected) {
                    assertTrue(rejected.getMessage().toLowerCase(java.util.Locale.ROOT).contains(expectedRejection), rejected.toString());
                    return 0;
                }
            })).toList();
            assertEquals(1, results.get(0).get(20, TimeUnit.SECONDS) + results.get(1).get(20, TimeUnit.SECONDS));
        }
    }

    @Test void simultaneousRequestsHaveOneWinner() throws Exception {
        var owner = account("0923300011", UserRole.LANDLORD);
        var tenant = account("0923300012", UserRole.TENANT);
        Room room = rooms.save(Room.builder().landlord(owner).roomName("Viewing").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        Runnable book = () -> tenants.createRequest(tenant.getEmail(), room.getId(), new RentalRequestDto());
        race(book, book, "đang có một yêu cầu");
        var pending = requests.findAll().stream().filter(r -> r.getRoom().getId().equals(room.getId())).toList();
        assertEquals(1, pending.size());
        Long id = pending.getFirst().getId();
        race(() -> tenants.cancelRequest(tenant.getEmail(), id),
                () -> landlords.updateRequestStatus(owner.getEmail(), id, "ACCEPTED", null), "yêu cầu");
        RequestStatus status = requests.findById(id).orElseThrow().getStatus();
        assertTrue(status == RequestStatus.CANCELLED || status == RequestStatus.ACCEPTED);
    }

    @Test void notificationIsOnlyPublishedAfterCommit() {
        User user = account("0923300013", UserRole.TENANT);
        for (boolean rollback : new boolean[]{true, false}) {
            transactions.executeWithoutResult(tx -> {
                notifications.sendNotification(user, "Test", "Test");
                verify(messaging, never()).convertAndSendToUser(eq(user.getEmail()), eq("/queue/notifications"), any(Notification.class));
                if (rollback) tx.setRollbackOnly();
            });
        }
        verify(messaging, times(1)).convertAndSendToUser(eq(user.getEmail()), eq("/queue/notifications"), any(Notification.class));
    }
}
