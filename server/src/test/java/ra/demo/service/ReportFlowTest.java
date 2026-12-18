package ra.demo.service;

import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class ReportFlowTest {
    @Autowired UserRepository users;
    @Autowired RoomRepository rooms;
    @Autowired ReportService reports;
    @Autowired ra.demo.service.common.NotificationService notifications;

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

    @Test void reportsArePrivateAndOnlyOneAdminCanDecide() throws Exception {
        var owner = account("0923310011", UserRole.LANDLORD);
        var tenant = account("0923310012", UserRole.TENANT);
        var other = account("0923310013", UserRole.TENANT);
        var admin = account("0923310014", UserRole.ADMIN);
        var second = account("0923310015", UserRole.ADMIN);
        var room = rooms.save(Room.builder().landlord(owner).roomName("Listing").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        var id = reports.createReport(tenant.getEmail(), room.getId(), "Giá sai").id();
        assertEquals(id, reports.createReport(tenant.getEmail(), room.getId(), "Giá sai").id());
        var page = org.springframework.data.domain.PageRequest.of(0, 10);
        assertTrue(reports.history(other.getEmail(), page).isEmpty());
        assertThrows(RuntimeException.class, () -> reports.resolveReport(admin.getEmail(), id,
                new ReportService.Decision(ReportStatus.REJECTED, "OK", null, true, 1L)));
        assertThrows(RuntimeException.class, () -> reports.resolveReport(admin.getEmail(), id,
                new ReportService.Decision(ReportStatus.RESOLVED, "OK", null, true, 2L)));
        var reject = new ReportService.Decision(ReportStatus.REJECTED, "Giá đúng", "private", false, null);
        race(() -> reports.resolveReport(admin.getEmail(), id, reject),
             () -> reports.resolveReport(second.getEmail(), id, reject), "đã được xử lý");
        var receipt = reports.history(tenant.getEmail(), page).getContent().getFirst();
        assertEquals("Giá đúng", receipt.reply());
        assertFalse(receipt.toString().contains("private"));
        assertTrue(notifications.getNotificationsForUser(owner.getEmail()).isEmpty());
        assertEquals(UserStatus.ACTIVE, users.findById(owner.getId()).orElseThrow().getStatus());
        assertEquals(RoomStatus.DISPLAYING, rooms.findById(room.getId()).orElseThrow().getStatus());
    }

    @Test void confirmedLockOnlyAffectsTheNamedOwner() {
        var owner = account("0923310021", UserRole.LANDLORD);
        var other = account("0923310022", UserRole.LANDLORD);
        var tenant = account("0923310023", UserRole.TENANT);
        var admin = account("0923310024", UserRole.ADMIN);
        var room = rooms.save(Room.builder().landlord(owner).roomName("Test").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        var id = reports.createReport(tenant.getEmail(), room.getId(), "Thông tin sai").id();
        long impact = reports.lockImpact(admin.getEmail(), id);
        assertEquals(1, impact);
        reports.resolveReport(admin.getEmail(), id,
                new ReportService.Decision(ReportStatus.RESOLVED, "public", "private", true, impact));
        assertEquals(UserStatus.LOCKED, users.findById(owner.getId()).orElseThrow().getStatus());
        assertEquals(UserStatus.ACTIVE, users.findById(other.getId()).orElseThrow().getStatus());
        assertEquals(RoomStatus.INACTIVE, rooms.findById(room.getId()).orElseThrow().getStatus());
        var alerts = notifications.getNotificationsForUser(owner.getEmail());
        assertEquals(1, alerts.size());
        assertFalse(alerts.getFirst().getContent().contains("private"));
        assertFalse(alerts.getFirst().getContent().contains(tenant.getEmail()));
        assertEquals("public", reports.history(tenant.getEmail(), org.springframework.data.domain.PageRequest.of(0, 10))
                .getContent().getFirst().reply());
    }
}
