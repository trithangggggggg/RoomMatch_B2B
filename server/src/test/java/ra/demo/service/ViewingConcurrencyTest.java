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
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.exception.CustomException;
import ra.demo.service.landlord.LandlordContractService;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.NotificationService;
import ra.demo.service.landlord.LandlordRentalRequestService;
import ra.demo.service.tenant.TenantRentalRequestService;

import static ra.demo.service.common.ViewingHoldService.Action.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
class ViewingConcurrencyTest {
    @Autowired UserRepository users;
    @Autowired RoomRepository rooms;
    @Autowired RentalRequestRepository requests;
    @Autowired TenantRentalRequestService tenants;
    @Autowired LandlordContractService contracts;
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

    @Test void publicSampleRejectsViewingsHoldsAndContracts() {
        var owner = account("0923399101", UserRole.LANDLORD);
        var tenant = account("0923399102", UserRole.TENANT);
        var room = rooms.save(Room.builder().landlord(owner).roomName("Demo").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).sampleListing(true).build());
        for (boolean direct : new boolean[]{false, true}) {
            var dto = new RentalRequestDto();
            dto.setDirectHold(direct);
            assertEquals(409, assertThrows(CustomException.class,
                    () -> tenants.createRequest(tenant.getEmail(), room.getId(), dto)).getStatus());
        }
        var contract = new ContractRequest();
        contract.setRoomId(room.getId());
        assertEquals(409, assertThrows(CustomException.class,
                () -> contracts.createContract(owner.getId(), contract)).getStatus());
    }

    @Test void simultaneousRequestsHaveOneWinner() throws Exception {
        var owner = account("0923300011", UserRole.LANDLORD);
        var tenant = account("0923300012", UserRole.TENANT);
        Room room = rooms.save(Room.builder().landlord(owner).roomName("Viewing").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        var dto = new RentalRequestDto();
        dto.setPreferredViewingTime(java.time.LocalDateTime.now(ra.demo.service.common.PaymentTerms.ZONE).plusDays(1).toString());
        Runnable book = () -> tenants.createRequest(tenant.getEmail(), room.getId(), dto);
        race(book, book, "đang có một yêu cầu");
        var pending = requests.findAll().stream().filter(r -> r.getRoom().getId().equals(room.getId())).toList();
        assertEquals(1, pending.size());
        Long id = pending.getFirst().getId();
        race(() -> tenants.cancelRequest(tenant.getEmail(), id),
                () -> landlords.updateRequestStatus(owner.getEmail(), id, "ACCEPTED", null), "yêu cầu");
        RequestStatus status = requests.findById(id).orElseThrow().getStatus();
        assertTrue(status == RequestStatus.CANCELLED || status == RequestStatus.ACCEPTED);
    }

    @Autowired ra.demo.service.common.ViewingHoldService holds;
    @Autowired ra.demo.service.admin.AdminRentalRequestService deposits;
    @Autowired ra.demo.service.common.ContactAccessService contacts;

    private RentalRequest viewed(User owner, User tenant, Room room) {
        var dto = new RentalRequestDto();
        dto.setPreferredViewingTime(java.time.LocalDateTime.now(ra.demo.service.common.PaymentTerms.ZONE).plusDays(2).toString());
        Long id = tenants.createRequest(tenant.getEmail(), room.getId(), dto).getId();
        assertFalse(contacts.canShareInChat(tenant.getId(), owner.getId()));
        var accepted = landlords.updateRequestStatus(owner.getEmail(), id, "ACCEPTED", null);
        assertNull(accepted.getAdminBankAccountNumber());
        assertTrue(contacts.canShareInChat(tenant.getId(), owner.getId()));
        assertThrows(RuntimeException.class, () -> tenants.tenantConfirmDeposit(tenant.getEmail(), id));
        assertThrows(RuntimeException.class, () -> holds.act(tenant.getEmail(), id, INTEREST, null));
        var booking = requests.findById(id).orElseThrow();
        booking.setViewingAt(java.time.Instant.now().minusSeconds(60));
        requests.save(booking);
        holds.act(tenant.getEmail(), id, INTEREST, null);
        return booking;
    }

    @Test void onlyOneQrAndEarlyWebhookCreditsOnlyThatBooking() throws Exception {
        var owner = account("0923300021", UserRole.LANDLORD);
        var a = account("0923300022", UserRole.TENANT);
        var b = account("0923300023", UserRole.TENANT);
        Room room = rooms.save(Room.builder().landlord(owner).roomName("Free").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        Long x = viewed(owner, a, room).getId();
        Long y = viewed(owner, b, room).getId();
        assertThrows(RuntimeException.class, () -> holds.act(a.getEmail(), x, APPROVE, null));
        race(() -> holds.act(owner.getEmail(), x, APPROVE, null),
                () -> holds.act(owner.getEmail(), y, APPROVE, null), "khách khác");
        var winner = requests.findAllByRoom(room).stream().filter(RentalRequest::paymentOpen).findFirst().orElseThrow();
        Long id = winner.getId();
        deposits.receiveDeposit(id, winner.getDepositAmount() + 1);
        assertTrue(requests.findById(id).orElseThrow().paymentOpen());
        deposits.receiveDeposit(id, winner.getDepositAmount());
        deposits.receiveDeposit(id, winner.getDepositAmount());
        assertEquals(HoldStage.SIGNING, requests.findById(id).orElseThrow().getHoldStage());
        assertEquals(RoomStatus.TEMPORARILY_HIDDEN, rooms.findById(room.getId()).orElseThrow().getStatus());
        assertEquals(RequestStatus.REJECTED, requests.findById(id.equals(x) ? y : x).orElseThrow().getStatus());
    }

    @Test void reviewPausesSigningAndOnlyAdminCanResume() {
        var owner = account("0923300041", UserRole.LANDLORD);
        var a = account("0923300042", UserRole.TENANT);
        var admin = account("0923300043", UserRole.ADMIN);
        Room room = rooms.save(Room.builder().landlord(owner).roomName("Review").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        Long id = viewed(owner, a, room).getId();
        holds.act(owner.getEmail(), id, APPROVE, null);
        tenants.tenantConfirmDeposit(a.getEmail(), id);
        assertThrows(RuntimeException.class, () -> holds.act(owner.getEmail(), id, NOT_RECEIVED, null));
        deposits.adminConfirmDeposit(admin.getEmail(), id);
        assertThrows(RuntimeException.class, () -> holds.act(admin.getEmail(), id, NOT_RECEIVED, null));
        holds.act(a.getEmail(), id, REQUEST_REVIEW, null);
        assertEquals(HoldStage.REVIEW, requests.findById(id).orElseThrow().getHoldStage());
        assertThrows(RuntimeException.class, () -> holds.act(owner.getEmail(), id, RESUME, null));
        holds.act(admin.getEmail(), id, RESUME, null);
        assertEquals(HoldStage.SIGNING, requests.findById(id).orElseThrow().getHoldStage());
        landlords.cancelPaidViewing(owner.getEmail(), id);
        deposits.adminRefundDeposit(admin.getEmail(), id, "Hoàn đủ");
        assertEquals(RequestStatus.REFUNDED, requests.findById(id).orElseThrow().getStatus());
        assertEquals(RoomStatus.DISPLAYING, rooms.findById(room.getId()).orElseThrow().getStatus());
    }

    @Test void expiredPaymentCannotBeConfirmedOrReused() {
        var owner = account("0923300031", UserRole.LANDLORD);
        var a = account("0923300032", UserRole.TENANT);
        Room room = rooms.save(Room.builder().landlord(owner).roomName("Timeout").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        Long id = viewed(owner, a, room).getId();
        holds.act(owner.getEmail(), id, APPROVE, null);
        var unpaid = requests.findById(id).orElseThrow();
        unpaid.setStageDeadline(java.time.Instant.now().minusSeconds(1));
        requests.save(unpaid);
        assertThrows(RuntimeException.class, () -> tenants.tenantConfirmDeposit(a.getEmail(), id));
        holds.expire(id);
        deposits.receiveDeposit(id, unpaid.getDepositAmount());
        assertEquals(RequestStatus.REJECTED, requests.findById(id).orElseThrow().getStatus());
        assertEquals(RoomStatus.DISPLAYING, rooms.findById(room.getId()).orElseThrow().getStatus());
        assertFalse(contacts.canShareInChat(a.getId(), owner.getId()));
    }

    @Test void directBookingRequiresOwnerApprovalAndNoViewing() {
        var owner = account("0923300051", UserRole.LANDLORD);
        var tenant = account("0923300052", UserRole.TENANT);
        var room = rooms.save(Room.builder().landlord(owner).roomName("Direct").address("Test")
                .area(20d).price(2000000d).status(RoomStatus.DISPLAYING).build());
        var dto = new RentalRequestDto();
        dto.setDirectHold(true);
        var r = tenants.createRequest(tenant.getEmail(), room.getId(), dto);
        assertNull(r.getViewingAt());
        assertFalse(r.paymentOpen());
        assertThrows(RuntimeException.class, () -> tenants.tenantConfirmDeposit(tenant.getEmail(), r.getId()));
        assertThrows(RuntimeException.class, () -> landlords.updateRequestStatus(owner.getEmail(), r.getId(), "ACCEPTED", null));
        holds.act(owner.getEmail(), r.getId(), APPROVE, null);
        assertTrue(requests.findById(r.getId()).orElseThrow().paymentOpen());
        assertTrue(requests.searchAllRequestsForAdmin("Direct", null, HoldStage.PAYMENT_DUE,
                org.springframework.data.domain.Pageable.unpaged()).stream().anyMatch(x -> x.getId().equals(r.getId())));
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
