package ra.demo.service;

import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.model.dto.request.*;
import ra.demo.repository.*;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.admin.*;
import ra.demo.service.common.*;
import ra.demo.service.landlord.*;
import ra.demo.service.tenant.ReviewService;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static ra.demo.model.enums.PayoutStatus.*;
import static ra.demo.service.common.PaymentTerms.ZONE;

@SpringBootTest(properties="spring.datasource.url=jdbc:h2:mem:reputation;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;NON_KEYWORDS=MONTH,YEAR;LOCK_TIMEOUT=10000")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ReputationIntegrationTest {
    @Autowired EntityManager em;
    @Autowired ReputationService reputation;
    @Autowired ReputationLogRepository logs;
    @Autowired SettlementService settlement;
    @Autowired ReviewService reviews;
    @Autowired UserRepository users;
    @Autowired LandlordRoomService listings;
    @Autowired LandlordRentalRequestService viewings;
    @Autowired AdminRentalRequestService deposits;
    @Autowired TransactionTemplate tx;
    @Autowired MockMvc mvc;
    @Autowired JwtTokenProvider jwt;
    private static final AtomicInteger seq = new AtomicInteger(915000000);

    private User user(UserRole role, int score) {
        String phone = "0" + seq.incrementAndGet();
        User user = User.builder().fullName(role.name()).email(phone+"@example.org").phoneNumber(phone)
                .password("unused").role(role).status(UserStatus.ACTIVE).ekycStatus(EkycStatus.VERIFIED)
                .reputationScore(score).build();
        em.persist(user);
        return user;
    }

    private User owner(int score) { return user(UserRole.LANDLORD, score); }
    private User tenant() { return user(UserRole.TENANT, 80); }
    private Room room(User owner) {
        Room r = Room.builder().landlord(owner).roomName("Test "+owner.getId()).address("HN")
                .price(3000000d).area(25d).status(RoomStatus.DISPLAYING).latitude(21.02).longitude(105.85).build();
        em.persist(r);
        return r;
    }

    private Invoice invoice(Room r, User tenant, PayoutStatus state) {
        Contract c = Contract.builder().room(r).landlord(r.getLandlord()).tenant(tenant).monthlyRent(r.getPrice())
                .startDate(LocalDate.now()).endDate(LocalDate.now().plusMonths(12)).status(ContractStatus.ACTIVE)
                .depositAmount(50000d).build();
        em.persist(c);
        Invoice i = Invoice.builder().contract(c).status(InvoiceStatus.PAID).month(1).year(2026)
                .dueDate(LocalDate.now()).build();
        PaymentTerms.firstInvoice(i, null, 50000);
        i.setPayoutStatus(state);
        em.persist(i);
        return i;
    }

    private void pay(Room room, User tenant) {
        settlement.disburse("admin", invoice(room, tenant, READY_FOR_DISBURSEMENT).getId());
    }

    @ParameterizedTest
    @EnumSource(value = PayoutStatus.class, names = "DISBURSED", mode = EnumSource.Mode.EXCLUDE)
    void noPointsBeforeActualDisbursementOrAfterRefund(PayoutStatus state) {
        var owner = owner(80);
        reputation.settled(invoice(room(owner), tenant(), state));
        assertEquals(80, owner.getReputationScore());
    }

    @Test void rewardsAreIdempotentLimitedTo15AndExcludeRepeatTenantsFor12Months() {
        var owner = owner(60);
        var tenant = tenant();
        var room = room(owner);
        var first = invoice(room,tenant,READY_FOR_DISBURSEMENT);
        settlement.disburse("admin", first.getId());
        reputation.settled(first);
        pay(room(owner),tenant);
        assertEquals(65,owner.getReputationScore());
        var log = logs.findByLandlordIdOrderByIdDesc(owner.getId(),PageRequest.of(0,1)).getContent().getFirst();
        em.createQuery("update ReputationLog l set l.occurredAt=:old where l.id=:id")
                .setParameter("old", ZonedDateTime.now(ZONE).minusMonths(13).toInstant())
                .setParameter("id", log.getId()).executeUpdate();
        pay(room,tenant);
        assertEquals(70,owner.getReputationScore());
        for (int n=0; n<4; n++) pay(room,tenant());
        assertEquals(80,owner.getReputationScore());
        assertEquals(15,logs.awarded(owner.getId(),YearMonth.now(ZONE).atDay(1).atStartOfDay(ZONE).toInstant()));
    }

    @ParameterizedTest
    @CsvSource({"5,DISBURSED,82","4,DISBURSED,80","5,REFUNDED,80","5,WAITING_CHECKIN,80","5,PARTIALLY_REFUNDED,80"})
    void realReviewOnlyRewardsFiveStarsAfterEscrow(int rating, PayoutStatus state, int score) {
        var owner = owner(80);
        var tenant = tenant();
        var room = room(owner);
        var invoice = invoice(room,tenant,state);
        invoice.getContract().setStatus(ContractStatus.EXPIRED);
        var request = new ReviewRequest();
        request.setContractId(invoice.getContract().getId());
        request.setRating(rating);
        Review review = reviews.addReview(tenant.getEmail(),room.getId(),request);
        reputation.reviewed(review);
        assertEquals(score, owner.getReputationScore());
    }

    @Test void reviewBeforeEscrowIsCreditedOnceWhenDisbursed() {
        var owner = owner(80);
        var tenant = tenant();
        var room = room(owner);
        var invoice = invoice(room,tenant,READY_FOR_DISBURSEMENT);
        invoice.getContract().setStatus(ContractStatus.EXPIRED);
        var request = new ReviewRequest();
        request.setContractId(invoice.getContract().getId());
        request.setRating(5);
        reviews.addReview(tenant.getEmail(),room.getId(),request);
        assertEquals(80,owner.getReputationScore());
        settlement.disburse("admin",invoice.getId());
        assertEquals(87,owner.getReputationScore());
    }

    @ParameterizedTest
    @CsvSource({"89,0.08,240000","90,0.06,180000","100,0.06,180000"})
    void commissionReductionStartsAt90AndDoesNotRepriceExistingInvoices(int score, double rate, double fee) {
        var owner = owner(score);
        var invoice = invoice(room(owner),tenant(),WAITING_CHECKIN);
        owner.setReputationScore(40);
        assertEquals(rate,invoice.getPlatformCommissionRate());
        assertEquals(fee,invoice.getPlatformCommissionAmount());
        assertEquals(invoice.getRoomFee()-fee,invoice.getLandlordPayoutAmount());
    }

    private RentalRequest viewing(User landlord) {
        var request = RentalRequest.builder().tenant(tenant()).room(room(landlord)).status(RequestStatus.DEPOSIT_CONFIRMED)
                .depositAmount(50000d).build();
        em.persist(request);
        return request;
    }

    @Test void landlordCancellationKeepsFundsPendingRefundAndCannotBeRepeated() {
        User owner = owner(80);
        RentalRequest request = viewing(owner);
        viewings.cancelPaidViewing(owner.getEmail(),request.getId());
        assertEquals(75,owner.getReputationScore());
        assertNotNull(request.getLandlordCancelledAt());
        assertEquals(RequestStatus.DEPOSIT_CONFIRMED,request.getStatus());
        assertThrows(CustomException.class, () -> viewings.cancelPaidViewing(owner.getEmail(),request.getId()));
        assertEquals(75,owner.getReputationScore());
    }

    @Test void mismatchRequiresExplicitAdminConfirmation() {
        var owner = owner(80);
        for (boolean confirmed : new boolean[]{false,true}) {
            var request = viewing(owner);
            request.setPostViewingFeedback(ViewingFeedback.MISMATCH_OR_UNAVAILABLE);
            deposits.adminRefundDeposit("admin",request.getId(),"Đã đối chiếu",confirmed);
            assertEquals(confirmed ? 70 : 80,owner.getReputationScore());
        }
    }

    @Test void reputationIsClampedAndRiskBlocksOnlyNewListings() {
        var low = owner(4);
        var request = viewing(low);
        reputation.viewingPenalty(request,ReputationEvent.OFF_PLATFORM);
        reputation.viewingPenalty(request,ReputationEvent.OFF_PLATFORM);
        assertEquals(0,low.getReputationScore());
        assertEquals(1,reputation.summary(low.getId()).history().size());
        var high = owner(98);
        pay(room(high),tenant());
        assertEquals(100,high.getReputationScore());
        var normal = owner(40);
        var input = new RoomRequest();
        input.setRoomName("R"); input.setPrice(2000000d); input.setArea(20d); input.setAddress("HN");
        assertNotNull(listings.createRoom(normal.getEmail(),input));
        assertEquals(403,assertThrows(CustomException.class,() -> listings.createRoom(low.getEmail(),input)).getStatus());
    }

    @ParameterizedTest
    @CsvSource({"60,true,false,62","79,true,false,80","85,true,false,85","60,false,false,60","60,true,true,60"})
    void recoveryNeedsActiveRoomAndCleanMonthAndCannotRunTwice(int before, boolean active, boolean penalty, int expected) {
        var owner = owner(before);
        var r = room(owner);
        var month = YearMonth.now(ZONE).minusMonths(1);
        if (!active) r.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
        em.flush();
        em.createNativeQuery("update rooms set created_at=? where id=?")
                .setParameter(1,month.atDay(4).atStartOfDay()).setParameter(2,r.getId()).executeUpdate();
        if (penalty) logs.save(ReputationLog.builder().landlordId(owner.getId()).event(ReputationEvent.CANCELLED_VIEWING)
                .eventKey("prior").delta(-5).scoreAfter(before).occurredAt(month.atDay(8).atStartOfDay(ZONE).toInstant()).build());
        reputation.recover(owner.getId(), month);
        reputation.recover(owner.getId(), month);
        assertEquals(expected,owner.getReputationScore());
    }

    @Test void rankingMixesAgeTrustAndFirst30DaysBeforePaginationAndPreservesExplicitSorts() throws Exception {
        var established = owner(100);
        var newcomer = owner(80);
        var low = owner(69);
        var normal = owner(70);
        newcomer.setEkycVerifiedAt(LocalDateTime.now().minusDays(29));
        established.setEkycVerifiedAt(LocalDateTime.now().minusDays(31));
        var rooms = List.of(room(established), room(newcomer), room(low), room(normal));
        String search = "Ranking-"+established.getId();
        for (int n=0; n<rooms.size(); n++) {
            rooms.get(n).setRoomName(search);
            rooms.get(n).setPrice(1000d+n);
        }
        em.flush();
        // New +80 = .55 + .24 + .15, veteran +100 = .55 + .30, +70 = .55 + .21, +69 = .55
        for (boolean geo : List.of(false,true)) {
            var request = get("/api/rooms").param("search",search).param("size","2");
            if (geo) request.param("lat","21.02").param("lng","105.85").param("radius","2");
            mvc.perform(request).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(4))
                    .andExpect(jsonPath("$.content[0].landlordId").value(newcomer.getId()))
                    .andExpect(jsonPath("$.content[1].landlordId").value(established.getId()));
        }
        mvc.perform(get("/api/rooms").param("search",search).param("page","1").param("size","2"))
                .andExpect(jsonPath("$.content[0].landlordReputationScore").value(70))
                .andExpect(jsonPath("$.content[1].landlordReputationScore").value(69));
        mvc.perform(get("/api/rooms").param("search",search).param("sortBy","price").param("direction","DESC"))
                .andExpect(jsonPath("$.content[0].landlordId").value(normal.getId()));
        em.createNativeQuery("update rooms set created_at=? where id=?")
                .setParameter(1,LocalDateTime.now().minusDays(10)).setParameter(2,rooms.get(1).getId()).executeUpdate();
        mvc.perform(get("/api/rooms").param("search",search))
                .andExpect(jsonPath("$.content[0].landlordId").value(established.getId()))
                .andExpect(jsonPath("$.content[1].landlordId").value(normal.getId()));
    }

    @Test
    @Transactional(propagation=Propagation.NOT_SUPPORTED)
    void parallelPayoutsCannotExceedMonthlyCapOrLoseUpdates() throws Exception {
        var owner = tx.execute(t -> owner(60));
        var ids = tx.execute(t -> {
            var landlord = em.find(User.class,owner.getId());
            List<Long> result = new ArrayList<>();
            for (int i=0;i<5;i++) result.add(invoice(room(landlord),tenant(),READY_FOR_DISBURSEMENT).getId());
            return result;
        });
        try (var pool = Executors.newFixedThreadPool(5)) {
            var gate = new CyclicBarrier(5);
            List<Future<Void>> results = new ArrayList<>();
            for (Long id : ids) results.add(pool.submit(() -> {
                gate.await(10,TimeUnit.SECONDS);
                settlement.disburse("admin",id);
                return null;
            }));
            for (var result : results) result.get(25,TimeUnit.SECONDS);
        }
        assertEquals(75,users.findById(owner.getId()).orElseThrow().getReputationScore());
    }
}
