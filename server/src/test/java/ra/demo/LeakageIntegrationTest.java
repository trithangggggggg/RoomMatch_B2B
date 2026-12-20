package ra.demo;

import com.cloudinary.Cloudinary;
import com.cloudinary.Uploader;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.bean.override.mockito.MockReset;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.ChatMessageRequest;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.LeakageAlertRepository;
import ra.demo.repository.NotificationRepository;
import ra.demo.scheduler.ViewingFeedbackReminder;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.common.ChatService;
import ra.demo.service.landlord.LandlordRoomService;

import java.time.*;
import java.util.Map;

import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Transactional
class LeakageIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired EntityManager em;
    @Autowired JwtTokenProvider tokens;
    @Autowired LeakageAlertRepository alerts;
    @Autowired ChatService chat;
    @Autowired LandlordRoomService listings;
    @Autowired ViewingFeedbackReminder reminder;
    @Autowired NotificationRepository notifications;
    // The transaction cleanup must still see the fake uploader after the test method returns.
    @MockitoSpyBean(reset = MockReset.BEFORE) Cloudinary cloudinary;

    private User owner, tenant, admin;
    private Room room;
    private RentalRequest request;
    private String feedbackPath;
    private static final String ADMIN = "/api/v1/admin/leakage-alerts";
    private static final String OWNER = "/api/v1/landlord/leakage-alerts";

    private User user(UserRole role, String phone) {
        User user = User.builder().fullName(role.name()).email(phone + "@example.org").password("test")
                .phoneNumber(phone).role(role).status(UserStatus.ACTIVE).ekycStatus(EkycStatus.VERIFIED).build();
        em.persist(user);
        return user;
    }

    @BeforeEach void setup() {
        owner = user(UserRole.LANDLORD, "0987654321");
        tenant = user(UserRole.TENANT, "0987654322");
        admin = user(UserRole.ADMIN, "0987654323");
        room = Room.builder().landlord(owner).roomName("Phòng test").roomNumber("301").area(25d).price(3000000d)
                .description("Liên hệ zalo.me/example").latitude(21.02871).longitude(105.84711)
                .address("123A Đường Láng, Hà Nội").status(RoomStatus.TEMPORARILY_HIDDEN).build();
        em.persist(room);
        request = RentalRequest.builder().room(room).tenant(tenant).depositAmount(50000d)
                .status(RequestStatus.DEPOSIT_CONFIRMED).build();
        em.persist(request);
        feedbackPath = "/api/v1/rental-requests/" + request.getId() + "/post-viewing-feedback";
    }

    private String auth(User user) { return "Bearer " + tokens.generateToken(user.getEmail()); }

    private Contract activeLease() {
        var lease = Contract.builder().room(room).landlord(owner).tenant(tenant)
                .monthlyRent(2500000d).depositAmount(0d).startDate(LocalDate.now())
                .endDate(LocalDate.now().plusYears(1)).status(ContractStatus.ACTIVE).build();
        em.persist(lease);
        return lease;
    }

    @Test void helpPublicationChecksRoleRevisionAndChapterLinks() throws Exception {
        String path = "/api/admin/help-center";
        String data = """
                {"version":null,"chapters":[
                {"id":"pham-vi","title":"A","summary":"A","clauses":[["A","B"]]},
                {"id":"lich-hen","title":"B","summary":"B","clauses":[["C","D"]]}],
                "questions":[["pham-vi","ALL","Public","Yes"],["lich-hen","ADMIN","Private","No"]]}
                """;
        mvc.perform(put(path).header("Authorization", auth(owner)).contentType("application/json").content(data))
                .andExpect(status().isForbidden());
        mvc.perform(put(path).header("Authorization", auth(admin)).contentType("application/json")
                .content(data.replace("pham-vi", "missing"))).andExpect(status().isBadRequest());
        mvc.perform(put(path).header("Authorization", auth(admin)).contentType("application/json").content(data))
                .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(0));
        mvc.perform(get("/api/help-center").header("Authorization", auth(tenant)))
                .andExpect(jsonPath("$.questions.length()").value(1)).andExpect(jsonPath("$.questions[0][2]").value("Public"));
        mvc.perform(get("/api/help-center").header("Authorization", auth(admin)))
                .andExpect(jsonPath("$.questions.length()").value(2));
        mvc.perform(put(path).header("Authorization", auth(admin)).contentType("application/json")
                .content(data.replace("null", "0").replace("Public", "Revised")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1));
        mvc.perform(get("/api/help-center").header("Authorization", auth(owner)))
                .andExpect(jsonPath("$.questions[0][2]").value("Revised"));
        mvc.perform(put(path).header("Authorization", auth(admin)).contentType("application/json").content(data))
                .andExpect(status().isConflict());
    }

    @Test void landlordPublishesDirectlyAndAdminCanRestrictWithoutPublishingDrafts() throws Exception {
        var dto = new RoomRequest();
        dto.setRoomName("StudioMaiXanh");
        dto.setAddress("Cầu Giấy, Hà Nội");
        dto.setPrice(3500000d);
        dto.setArea(28d);
        var listing = listings.createRoom(owner.getEmail(), dto);
        assertEquals(RoomStatus.DRAFT, listing.getStatus());
        String path = "/api/rooms/" + listing.getId();
        String moderation = "/api/admin/rooms/" + listing.getId() + "/status";
        mvc.perform(put(moderation).param("status", "DISPLAYING").header("Authorization", auth(admin)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/rooms").param("search", dto.getRoomName())).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(put(path + "/status").param("status", "DISPLAYING").header("Authorization", auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DISPLAYING"));
        mvc.perform(get("/api/rooms").param("search", dto.getRoomName())).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(put(moderation).param("status", "TEMPORARILY_HIDDEN").header("Authorization", auth(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.hiddenByAdmin").value(true));
        mvc.perform(get("/api/rooms").param("search", dto.getRoomName())).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(put(path + "/status").param("status", "DISPLAYING").header("Authorization", auth(owner)))
                .andExpect(status().isBadRequest());
        mvc.perform(put(moderation).param("status", "RELEASE").header("Authorization", auth(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("TEMPORARILY_HIDDEN"));
        mvc.perform(put(path + "/status").param("status", "DISPLAYING").header("Authorization", auth(owner)))
                .andExpect(status().isOk());
    }

    @Test void rentalNicknameBelongsOnlyToTheLandlord() throws Exception {
        activeLease();
        String path = "/api/v1/contracts/active-contacts";
        String edit = path + "/" + tenant.getId() + "/nickname";
        mvc.perform(put(edit).header("Authorization", auth(owner)).contentType("application/json")
                .content("{\"nickname\":\"An 203\"}")).andExpect(status().isNoContent());
        mvc.perform(get(path).header("Authorization", auth(owner))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nickname").value("An 203"))
                .andExpect(jsonPath("$[0].partnerId").value(tenant.getId()));
        mvc.perform(get(path).header("Authorization", auth(tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nickname").doesNotExist())
                .andExpect(jsonPath("$[0].partnerId").value(owner.getId()));
        mvc.perform(put(edit).header("Authorization", auth(owner)).contentType("application/json")
                .content("{\"nickname\":\"\"}")).andExpect(status().isNoContent());
        mvc.perform(get(path).header("Authorization", auth(owner))).andExpect(jsonPath("$[0].nickname").doesNotExist());
        mvc.perform(put(edit).header("Authorization", auth(user(UserRole.LANDLORD, "0987654377")))
                .contentType("application/json").content("{\"nickname\":\"Other\"}")).andExpect(status().isForbidden());
    }

    @Test void invoiceCanOnlyBeSentOncePerVersionToItsOwnConversation() {
        var bill = Invoice.builder().contract(activeLease()).month(7).year(2026)
                .roomFee(2500000d).totalAmount(2500000d).status(InvoiceStatus.UNPAID)
                .dueDate(LocalDate.now().plusDays(3)).build();
        em.persist(bill);
        var msg = new ChatMessageRequest();
        msg.setReceiverId(tenant.getId());
        msg.setConversationId(chat.getOrCreateConversation(owner.getEmail(), tenant.getId(), room.getId()).getId());
        msg.setType(MessageType.INVOICE);
        msg.setAttachmentId(bill.getId());
        msg.setContent("Hóa đơn tháng 7");
        assertTrue(chat.sendMessage(owner.getEmail(), msg).getContent().contains("2.500.000"));
        em.flush();
        assertEquals(409, assertThrows(CustomException.class, () -> chat.sendMessage(owner.getEmail(), msg)).getStatus());
        assertEquals(1, chat.getConversationMessages(tenant.getEmail(), msg.getConversationId()).size());
        bill.setTotalAmount(2600000d);
        em.flush();
        assertTrue(chat.sendMessage(owner.getEmail(), msg).getContent().contains("2.600.000"));
        msg.setConversationId(chat.getOrCreateConversation(owner.getEmail(), tenant.getId(), null).getId());
        assertEquals(403, assertThrows(CustomException.class, () -> chat.sendMessage(owner.getEmail(), msg)).getStatus());
    }

    @Test void manualDeactivationAfterPositiveViewingRaisesOneHighAlert() {
        request.setDepositConfirmedAt(LocalDateTime.now().minusDays(6));
        request.setPostViewingFeedback(ViewingFeedback.MATCHED_WAITING_CONTRACT);
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        var alert = alerts.findAll().getFirst();
        assertEquals(LeakageTrigger.POSITIVE_VIEWING_THEN_HIDDEN, alert.getTriggerType());
        assertEquals(LeakageSeverity.HIGH, alert.getSeverity());
        assertEquals(LeakageStatus.OPEN, alert.getStatus());
        assertEquals(owner, alert.getLandlord());
        assertEquals(tenant, alert.getTenant());
        assertEquals(UserStatus.ACTIVE, owner.getStatus());
        assertEquals(RequestStatus.DEPOSIT_CONFIRMED, request.getStatus());
    }

    @Test void manualHideThenDeactivateDoesNotDuplicateAlert() {
        room.setStatus(RoomStatus.DISPLAYING);
        request.setDepositConfirmedAt(LocalDateTime.now().minusHours(2));
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "TEMPORARILY_HIDDEN");
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        assertEquals(1, alerts.count());
        var alert = alerts.findAll().getFirst();
        assertEquals(LeakageTrigger.ROOM_HIDDEN_AFTER_VIEWING, alert.getTriggerType());
        assertEquals(LeakageSeverity.MEDIUM, alert.getSeverity());
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.EnumSource(ContractStatus.class)
    void evenAnotherTenantsContractInTheWindowPreventsFlag(ContractStatus status) {
        request.setDepositConfirmedAt(LocalDateTime.now().minusDays(1));
        request.setPostViewingFeedback(ViewingFeedback.MATCHED_WAITING_CONTRACT);
        var other = user(UserRole.TENANT, "0987654328");
        em.persist(Contract.builder().room(room).tenant(other).landlord(owner).status(status).monthlyRent(3000000d)
                .depositAmount(50000d).startDate(LocalDate.now().plusDays(15)).endDate(LocalDate.now().plusYears(1)).build());
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        assertEquals(0, alerts.count());
    }

    @Test void contractOnDifferentRoomDoesNotSuppressTheFlag() {
        request.setDepositConfirmedAt(LocalDateTime.now().minusDays(1));
        var other = Room.builder().landlord(owner).roomName("Phòng khác").address("HN")
                .area(24d).price(3000000d).status(RoomStatus.RENTED).build();
        em.persist(other);
        em.persist(Contract.builder().room(other).tenant(tenant).landlord(owner).status(ContractStatus.ACTIVE)
                .monthlyRent(3000000d).depositAmount(50000d).startDate(LocalDate.now()).endDate(LocalDate.now().plusYears(1)).build());
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        assertEquals(1, alerts.count());
        assertEquals(room.getId(), alerts.findAll().getFirst().getRoom().getId());
    }

    @Test void noFlagForAdminNoOpOrOlderDeposit() {
        request.setDepositConfirmedAt(LocalDateTime.now().minusHours(1));
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "TEMPORARILY_HIDDEN");
        listings.changeRoomStatus(admin.getEmail(), room.getId(), "DISPLAYING");
        listings.changeRoomStatus(admin.getEmail(), room.getId(), "TEMPORARILY_HIDDEN");
        request.setDepositConfirmedAt(LocalDateTime.now().minusDays(7).minusSeconds(1));
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        assertEquals(0, alerts.count());
    }

    @Test void depositsNotYetConfirmedDoNotRaiseFlags() {
        request.setStatus(RequestStatus.DEPOSIT_SUBMITTED);
        listings.changeRoomStatus(owner.getEmail(), room.getId(), "INACTIVE");
        assertEquals(0, alerts.count());
    }

    @Test void depositApprovalAutomaticallyHidesRoomWithoutAlert() {
        room.setStatus(RoomStatus.DISPLAYING);
        request.setStatus(RequestStatus.DEPOSIT_SUBMITTED);
        deposits.receiveDeposit(request.getId(), 50000);
        assertNotNull(request.getDepositConfirmedAt());
        assertEquals(RoomStatus.TEMPORARILY_HIDDEN, room.getStatus());
        assertEquals(0, alerts.count());
    }

    @Autowired ra.demo.service.admin.AdminRentalRequestService deposits;

    private ResultActions detail(User viewer) throws Exception {
        var call = get("/api/rooms/" + room.getId());
        if (viewer != null) call.header("Authorization", auth(viewer));
        return mvc.perform(call).andExpect(status().isOk());
    }

    @Test void accessIsScopedToTheRoomAndAuthenticatedViewer() throws Exception {
        detail(null).andExpect(jsonPath("$.landlordContactUnlocked").value(false))
                .andExpect(jsonPath("$.landlordPhone").doesNotExist()).andExpect(jsonPath("$.roomNumber").doesNotExist())
                .andExpect(jsonPath("$.address").value("Đường Láng, Hà Nội"))
                .andExpect(jsonPath("$.description").value("Liên hệ ***"))
                .andExpect(jsonPath("$.latitude").value(room.getLatitude())).andExpect(jsonPath("$.longitude").value(room.getLongitude()));
        detail(user(UserRole.TENANT, "0987654324")).andExpect(jsonPath("$.landlordPhone").doesNotExist());
        detail(user(UserRole.LANDLORD, "0987654325")).andExpect(jsonPath("$.landlordPhone").doesNotExist());
        for (User authorized : new User[]{owner, admin, tenant}) {
            detail(authorized).andExpect(jsonPath("$.landlordPhone").value(owner.getPhoneNumber()))
                    .andExpect(jsonPath("$.address").value(room.getAddress())).andExpect(jsonPath("$.latitude").value(room.getLatitude()));
        }
        request.setStatus(RequestStatus.DISBURSED);
        detail(tenant).andExpect(jsonPath("$.landlordContactUnlocked").value(true));
        for (RequestStatus status : new RequestStatus[]{RequestStatus.ACCEPTED, RequestStatus.DEPOSIT_SUBMITTED, RequestStatus.REFUNDED}) {
            request.setStatus(status);
            detail(tenant).andExpect(jsonPath("$.landlordPhone").doesNotExist());
            mvc.perform(get("/api/rental-requests/" + request.getId()).header("Authorization", auth(tenant)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.room.landlord.phoneNumber").doesNotExist())
                    .andExpect(jsonPath("$.room.address").value("Đường Láng, Hà Nội"));
        }
        Contract contract = Contract.builder().room(room).tenant(tenant).landlord(owner).monthlyRent(3000000d)
                .depositAmount(50000d).status(ContractStatus.PENDING_CONFIRM).startDate(LocalDate.now())
                .endDate(LocalDate.now().plusYears(1)).build();
        em.persist(contract);
        detail(tenant).andExpect(jsonPath("$.landlordPhone").doesNotExist());
        contract.setStatus(ContractStatus.ACTIVE);
        detail(tenant).andExpect(jsonPath("$.landlordPhone").value(owner.getPhoneNumber()));
        var conversation = chat.getOrCreateConversation(tenant.getEmail(), owner.getId(), null);
        var chatRequest = new ChatMessageRequest();
        chatRequest.setConversationId(conversation.getId());
        chatRequest.setReceiverId(owner.getId());
        chatRequest.setContent("zalo.me/example");
        assertFalse(chat.sendMessage(tenant.getEmail(), chatRequest).isContactFiltered());
        Room second = Room.builder().landlord(owner).roomName("Phòng khác").area(25d).price(3000000d)
                .address("456 Hà Nội").status(RoomStatus.DISPLAYING).build();
        em.persist(second);
        room = second;
        detail(tenant).andExpect(jsonPath("$.landlordPhone").doesNotExist());
    }

    @Test void chatMasksStorageAndPreviewUntilPartiesHaveADeposit() {
        request.setStatus(RequestStatus.ACCEPTED);
        var conversation = chat.getOrCreateConversation(tenant.getEmail(), owner.getId(), room.getId());
        var msg = new ChatMessageRequest();
        msg.setReceiverId(tenant.getId());
        msg.setConversationId(conversation.getId());
        msg.setContent("Gọi riêng 0987654321");
        var sent = chat.sendMessage(owner.getEmail(), msg);
        assertTrue(sent.isContactFiltered());
        assertEquals("*** ***", sent.getContent());
        assertEquals("*** ***", em.find(ChatMessage.class, sent.getId()).getContent());
        assertEquals("*** ***", em.find(Conversation.class, conversation.getId()).getLastMessage());
        request.setStatus(RequestStatus.DEPOSIT_CONFIRMED);
        assertEquals(msg.getContent(), chat.sendMessage(owner.getEmail(), msg).getContent());
        request.setStatus(RequestStatus.REFUNDED);
        assertTrue(chat.getConversationMessages(tenant.getEmail(), conversation.getId()).stream()
                .allMatch(m -> m.isContactFiltered() && m.getContent().equals("*** ***")));
    }

    @Test void cannotSaveListingWithContact() {
        var dto = new RoomRequest();
        dto.setDescription("Liên hệ zalo.me/test");
        assertThrows(CustomException.class, () -> listings.createRoom(owner.getEmail(), dto));
        assertThrows(CustomException.class, () -> listings.updateRoom(owner.getEmail(), room.getId(), dto));
    }

    private ResultActions feedback(User user, ViewingFeedback feedback) throws Exception {
        return mvc.perform(post(feedbackPath).header("Authorization", auth(user)).contentType("application/json")
                .content("{\"feedback\":\"" + feedback + "\"}"));
    }

    private LeakageAlert report() throws Exception {
        feedback(tenant, ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM).andExpect(status().isOk());
        return alerts.findAll().getFirst();
    }

    private void open(LeakageAlert alert) throws Exception {
        mvc.perform(put(ADMIN + "/" + alert.getId() + "/open-appeal").header("Authorization", auth(admin)))
                .andExpect(status().isOk());
    }

    private ResultActions resolve(LeakageAlert alert, LeakageStatus decision) throws Exception {
        return mvc.perform(put(ADMIN + "/" + alert.getId() + "/resolve").header("Authorization", auth(admin))
                .contentType("application/json").content("{\"status\":\"" + decision + "\",\"adminNote\":\"Đã kiểm tra\"}"));
    }

    private ResultActions appeal(LeakageAlert alert, User user) throws Exception {
        return mvc.perform(put(OWNER + "/" + alert.getId() + "/appeal").header("Authorization", auth(user))
                .contentType("application/json").content("{\"landlordAppealNote\":\"Xin đối chiếu\"}"));
    }

    @Test void onlyConfirmedAppointmentOwnerCanReportOnce() throws Exception {
        feedback(user(UserRole.TENANT, "0987654327"), ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM)
                .andExpect(status().isForbidden());
        request.setStatus(RequestStatus.DEPOSIT_SUBMITTED);
        feedback(tenant, ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM).andExpect(status().isConflict());
        request.setStatus(RequestStatus.DEPOSIT_CONFIRMED);
        LeakageAlert alert = report();
        assertEquals(LeakageSeverity.CRITICAL, alert.getSeverity());
        assertEquals(LeakageStatus.OPEN, alert.getStatus());
        feedback(tenant, ViewingFeedback.LANDLORD_FORCED_OFF_PLATFORM).andExpect(status().isConflict());
        assertEquals(1, alerts.count());
        var duplicate = new LeakageAlert();
        duplicate.setRoom(room);
        duplicate.setLandlord(owner);
        duplicate.setTenant(tenant);
        duplicate.setRentalRequest(request);
        duplicate.setSeverity(LeakageSeverity.CRITICAL);
        duplicate.setTriggerType(LeakageTrigger.TENANT_REPORTED_OFF_PLATFORM);
        assertThrows(DataIntegrityViolationException.class, () -> alerts.saveAndFlush(duplicate));
    }

    @Test void appealMustBeOpenedAndOnlyOwnerCanRespondThenRefundOnce() throws Exception {
        LeakageAlert alert = report();
        resolve(alert, LeakageStatus.CONFIRMED_VIOLATION).andExpect(status().isConflict());
        appeal(alert, owner).andExpect(status().isConflict());
        var start = Instant.now();
        open(alert);
        assertFalse(alert.getAppealDeadlineAt().isBefore(start.plus(Duration.ofHours(48))));
        assertFalse(alert.getAppealDeadlineAt().isAfter(Instant.now().plus(Duration.ofHours(48))));
        resolve(alert, LeakageStatus.CONFIRMED_VIOLATION).andExpect(status().isConflict());
        appeal(alert, user(UserRole.LANDLORD, "0987654328")).andExpect(status().isForbidden());
        appeal(alert, owner).andExpect(status().isOk());
        assertEquals(LeakageStatus.INVESTIGATING, alert.getStatus());
        assertEquals("Xin đối chiếu", alert.getLandlordAppealNote());
        appeal(alert, owner).andExpect(status().isConflict());
        resolve(alert, LeakageStatus.CONFIRMED_VIOLATION).andExpect(status().isOk());
        assertEquals(RequestStatus.REFUNDED, request.getStatus());
        assertEquals(50000d, request.getDepositAmount());
        assertEquals(RoomStatus.DISPLAYING, room.getStatus());
        assertNotNull(alert.getResolvedAt());
        assertEquals(50, owner.getReputationScore());
        resolve(alert, LeakageStatus.CONFIRMED_VIOLATION).andExpect(status().isConflict());
        assertEquals(50, owner.getReputationScore());
        assertEquals(1L, em.createQuery("select count(a) from AuditLog a where a.action='REFUND_DEPOSIT'", Long.class).getSingleResult());
    }

    @Test void deadlineClosesAppealAndFalsePositiveDoesNotRefund() throws Exception {
        LeakageAlert alert = report();
        open(alert);
        Instant deadline = alert.getAppealDeadlineAt();
        assertTrue(alert.acceptsAppeal(deadline.minusNanos(1)));
        assertFalse(alert.acceptsAppeal(deadline));
        assertTrue(alert.readyForDecision(deadline));
        alert.setAppealDeadlineAt(Instant.now().minusSeconds(1));
        mvc.perform(get(ADMIN).param("status", "APPEAL_PENDING").header("Authorization", auth(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].canResolve").value(true))
                .andExpect(jsonPath("$.content[0].canAppeal").value(false));
        appeal(alert, owner).andExpect(status().isConflict());
        resolve(alert, LeakageStatus.FALSE_POSITIVE).andExpect(status().isOk());
        assertEquals(RequestStatus.DEPOSIT_CONFIRMED, request.getStatus());
        assertEquals(LeakageStatus.FALSE_POSITIVE, alert.getStatus());
        assertEquals(80, owner.getReputationScore());
    }

    @Test void cannotRefundDepositAlreadyCreditedToAnInvoice() throws Exception {
        LeakageAlert alert = report();
        open(alert);
        alert.setAppealDeadlineAt(Instant.now().minusSeconds(1));
        Contract contract = Contract.builder().room(room).tenant(tenant).landlord(owner).monthlyRent(3000000d)
                .depositAmount(50000d).status(ContractStatus.ACTIVE).startDate(LocalDate.now())
                .endDate(LocalDate.now().plusYears(1)).build();
        em.persist(contract);
        em.persist(Invoice.builder().contract(contract).month(12).year(2026).roomFee(3000000d)
                .status(InvoiceStatus.UNPAID).dueDate(LocalDate.now()).totalAmount(2950000d)
                .viewingRequestId(request.getId()).viewingDepositCredit(50000d).build());
        mvc.perform(get(ADMIN).header("Authorization", auth(admin))).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].depositCredited").value(true));
        resolve(alert, LeakageStatus.CONFIRMED_VIOLATION).andExpect(status().isConflict());
        assertEquals(RequestStatus.DEPOSIT_CONFIRMED, request.getStatus());
        assertEquals(LeakageStatus.APPEAL_PENDING, alert.getStatus());
    }

    @Test void positiveViewingCreatesNoAlertOrReminder() throws Exception {
        feedback(tenant, ViewingFeedback.MATCHED_WAITING_CONTRACT).andExpect(status().isOk());
        request.setPreferredViewingTime(LocalDateTime.now().minusDays(2).toString());
        reminder.remind();
        assertNull(request.getFeedbackRemindedAt());
        assertEquals(0, alerts.count());
        mvc.perform(get("/api/rental-requests/my-requests").header("Authorization", auth(tenant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].postViewingFeedback").value("MATCHED_WAITING_CONTRACT"));
    }

    @Test void remindsOnceAfter24HoursAndRecordsMismatchWithoutAccusation() throws Exception {
        var now = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        request.setPreferredViewingTime(now.minusHours(23).toString());
        reminder.remind();
        assertNull(request.getFeedbackRemindedAt());
        request.setPreferredViewingTime(now.minusHours(25).toString());
        reminder.remind();
        reminder.remind();
        assertEquals(1, notifications.countByUserAndIsReadFalse(tenant));
        feedback(tenant, ViewingFeedback.MISMATCH_OR_UNAVAILABLE).andExpect(status().isOk());
        assertEquals(1, notifications.countByUserAndIsReadFalse(admin));
        assertEquals(ViewingFeedback.MISMATCH_OR_UNAVAILABLE, request.getPostViewingFeedback());
        assertEquals(0, alerts.count());
    }

    private MockMultipartFile image() {
        return new MockMultipartFile("images", "test.jpg", "image/jpeg", new byte[]{(byte)255, (byte)216, (byte)255, 0});
    }

    @Test void rejectsFakeImageAndDoesNotSendAnythingToCloudinary() throws Exception {
        var fake = new MockMultipartFile("images", "photo.jpg", "image/jpeg", "fake".getBytes());
        mvc.perform(multipart(feedbackPath).file(image()).file(fake)
                        .param("feedback", "LANDLORD_FORCED_OFF_PLATFORM").header("Authorization", auth(tenant)))
                .andExpect(status().isBadRequest());
        verify(cloudinary, never()).uploader();
        assertEquals(0, alerts.count());
    }

    @Test void rejectsFourthImageBeforeUpload() throws Exception {
        mvc.perform(multipart(feedbackPath).file(image()).file(image()).file(image()).file(image())
                .param("feedback", "LANDLORD_FORCED_OFF_PLATFORM").header("Authorization", auth(tenant)))
                .andExpect(status().isBadRequest());
        verify(cloudinary, never()).uploader();
        assertEquals(0, alerts.count());
    }

    @Test void privateImagesFromBothSidesAreSignedForAdminOnlyForFifteenMinutes() throws Exception {
        Uploader uploader = mock(Uploader.class);
        doReturn(uploader).when(cloudinary).uploader();
        when(uploader.upload(any(byte[].class), anyMap())).thenAnswer(call -> {
            Map<?, ?> opts = call.getArgument(1);
            assertEquals("authenticated", opts.get("type"));
            return Map.of("public_id", opts.get("public_id"), "format", "jpg", "type", "authenticated");
        });
        mvc.perform(multipart(feedbackPath).file(image()).param("feedback", "LANDLORD_FORCED_OFF_PLATFORM")
                        .param("evidenceNote", "Private note").header("Authorization", auth(tenant)))
                .andExpect(status().isOk());
        LeakageAlert alert = alerts.findAll().getFirst();
        assertFalse(alert.getEvidenceUrls().contains("https:"));
        mvc.perform(get(OWNER).header("Authorization", auth(owner))).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        open(alert);
        mvc.perform(get(OWNER).header("Authorization", auth(user(UserRole.LANDLORD, "0987654329"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(multipart(HttpMethod.PUT, OWNER + "/" + alert.getId() + "/appeal").file(image())
                        .param("landlordAppealNote", "Giải trình").header("Authorization", auth(owner)))
                .andExpect(status().isOk());
        mvc.perform(get(OWNER).header("Authorization", auth(owner))).andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Private note"))))
                .andExpect(content().string(not(containsString("roommatch/leakage"))));
        String path = ADMIN + "/" + alert.getId() + "/signed-urls";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        for (User user : new User[]{tenant, owner}) {
            mvc.perform(get(path).header("Authorization", auth(user))).andExpect(status().isForbidden());
        }
        long now = Instant.now().getEpochSecond();
        mvc.perform(get(path).header("Authorization", auth(admin))).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(jsonPath("$.length()").value(2)).andExpect(jsonPath("$[0].appeal").value(false))
                .andExpect(jsonPath("$[1].appeal").value(true))
                .andExpect(jsonPath("$[0].url", containsString("type=authenticated")))
                .andExpect(jsonPath("$[0].url", containsString("signature=")))
                .andExpect(jsonPath("$[0].url", anyOf(containsString("expires_at=" + (now + 900)),
                        containsString("expires_at=" + (now + 901)))));
    }
}
