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
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.scheduler.EscrowScheduler;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.admin.*;
import ra.demo.service.common.*;
import ra.demo.service.landlord.LandlordContractService;
import ra.demo.service.tenant.TenantInvoiceService;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static ra.demo.model.enums.PayoutStatus.*;

@SpringBootTest(properties = {
        "spring.datasource.url=${TROZI_TEST_ESCROW_URL:jdbc:h2:mem:escrow;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;NON_KEYWORDS=MONTH,YEAR;LOCK_TIMEOUT=10000}",
        "app.escrow.unlock-cron=-"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext
class EscrowIntegrationTest {
    // Commit fixtures first. Each actor runs through a real proxy in an independent transaction.
    @Autowired EntityManager em;
    @Autowired TransactionTemplate tx;
    @Autowired SettlementService settlement;
    @Autowired InvoiceRepository invoices;
    @Autowired ContractRepository contracts;
    @Autowired RentalRequestRepository requests;
    @Autowired LandlordContractService landlord;
    @Autowired TenantInvoiceService tenants;
    @Autowired AdminRentalRequestService deposits;
    @Autowired AdminRevenueService revenue;
    @Autowired EscrowScheduler scheduler;
    @Autowired InvoiceMapper mapper;
    @Autowired MockMvc mvc;
    @Autowired JwtTokenProvider tokens;

    private static final AtomicInteger sequence = new AtomicInteger(910000000);
    private User owner, tenant, admin;
    private Long id, contractId, requestId;
    private final LocalDate today = LocalDate.now(PaymentTerms.ZONE);

    private User user(UserRole role) {
        String phone = "0" + sequence.incrementAndGet();
        User user = User.builder().email(phone+"@example.org").phoneNumber(phone).fullName(role.name())
                .password("unused").role(role).status(UserStatus.ACTIVE).build();
        em.persist(user);
        return user;
    }

    private void fixture(int offset) {
        tx.executeWithoutResult(t -> {
            owner = user(UserRole.LANDLORD);
            tenant = user(UserRole.TENANT);
            admin = user(UserRole.ADMIN);
            Room room = Room.builder().landlord(owner).roomName("Escrow").address("HN").area(30d)
                    .price(3000000d).status(RoomStatus.RENTED).build();
            em.persist(room);
            RentalRequest request = RentalRequest.builder().room(room).tenant(tenant)
                    .status(RequestStatus.DEPOSIT_CONFIRMED).depositAmount(50000d).build();
            em.persist(request);
            requestId = request.getId();
            var start = today.plusDays(offset);
            Contract contract = Contract.builder().room(room).tenant(tenant).landlord(owner)
                    .monthlyRent(room.getPrice()).depositAmount(3000000d).startDate(start)
                    .endDate(start.plusYears(1)).status(ContractStatus.ACTIVE).build();
            em.persist(contract);
            contractId = contract.getId();
            Invoice invoice = Invoice.builder().contract(contract).month(start.getMonthValue())
                    .year(start.getYear()).dueDate(today).status(InvoiceStatus.UNPAID).build();
            PaymentTerms.firstInvoice(invoice, request, 50000d);
            em.persist(invoice);
            id = invoice.getId();
        });
    }

    private Invoice current() { return invoices.findById(id).orElseThrow(); }
    private void pay() { settlement.confirm("SEPAY", id, 5950000d); }
    private void checkIn() { settlement.checkIn(tenant.getId(), id); }
    private void dispute() { settlement.dispute(tenant.getId(), id, "Không giao phòng"); }
    private void send() { settlement.disburse(admin.getEmail(), id); }
    private void cancel() { landlord.terminateContract(owner.getId(), contractId); }
    private void resolve(PayoutStatus decision, Double refund) {
        settlement.resolve(admin.getEmail(), id, decision, refund, "Đã đối soát", null);
    }
    private String auth(User actor) { return "Bearer " + tokens.generateToken(actor.getEmail()); }

    @Test void paidWaitingCheckInAndDisbursementWithGuards() {
        fixture(0);
        assertThrows(CustomException.class, this::checkIn);
        assertThrows(CustomException.class, this::dispute);
        assertThrows(CustomException.class, this::send);
        pay();
        var paid = current();
        assertEquals(WAITING_CHECKIN, paid.getPayoutStatus());
        assertEquals(today.atStartOfDay(PaymentTerms.ZONE).plusHours(48).toInstant(), paid.getDisbursementUnlockAt());
        assertFalse(settlement.unlockIfDue(id));
        assertThrows(CustomException.class, this::send);
        assertThrows(CustomException.class, () -> resolve(DISBURSED, null));
        assertThrows(CustomException.class, () -> settlement.refundBeforeStart("admin", id, "Hủy"));
        assertThrows(CustomException.class, this::cancel);
        checkIn();
        assertEquals(READY_FOR_DISBURSEMENT, current().getPayoutStatus());
        assertNotNull(current().getCheckedInAt());
        assertThrows(CustomException.class, this::checkIn);
        assertThrows(CustomException.class, this::dispute);
        send();
        assertTerminal(DISBURSED);
    }

    private void assertTerminal(PayoutStatus state) {
        Invoice row = current();
        assertEquals(state, row.getPayoutStatus());
        assertNotNull(row.getPayoutAt());
        double heldDeposit = contracts.findById(contractId).orElseThrow().getHeldDepositAmount();
        assertEquals(6000000d, row.getRefundAmount()+row.getLandlordPayoutAmount()+row.getPlatformCommissionAmount()+heldDeposit);
        pay();
        assertThrows(CustomException.class, this::dispute);
        assertThrows(CustomException.class, this::checkIn);
        assertThrows(CustomException.class, this::send);
        assertThrows(CustomException.class, () -> resolve(REFUNDED, null));
        assertThrows(CustomException.class, () -> settlement.refundBeforeStart("admin", id, "Hủy"));
        assertFalse(settlement.unlockIfDue(id));
        assertEquals(row.getVersion(), current().getVersion());
        assertEquals(state, current().getPayoutStatus());
    }

    @Test void schedulerOnlyOpensDueInvoicesAndSupportsLegacyPaidRows() {
        fixture(-2);
        pay();
        assertThrows(CustomException.class, this::dispute);
        scheduler.unlockDueInvoices();
        assertEquals(READY_FOR_DISBURSEMENT, current().getPayoutStatus());
        assertNull(current().getPayoutAt());
        assertNull(current().getCheckedInAt());
        assertFalse(settlement.unlockIfDue(id));
        fixture(3);
        pay();
        tx.executeWithoutResult(t -> {
            Invoice row = current();
            row.setPayoutStatus(PENDING);
            row.setDisbursementUnlockAt(null);
        });
        scheduler.unlockDueInvoices();
        assertEquals(WAITING_CHECKIN, current().getPayoutStatus());
        assertNotNull(current().getDisbursementUnlockAt());
    }

    @ParameterizedTest
    @EnumSource(value=PayoutStatus.class, names={"DISBURSED","REFUNDED","PARTIALLY_REFUNDED"})
    void disputedMoneyRemainsFrozenPastSlaUntilAdminDecision(PayoutStatus decision) {
        fixture(0);
        pay();
        assertThrows(CustomException.class, () -> settlement.dispute(tenant.getId(), id, "  "));
        dispute();
        var frozen = current();
        assertEquals(DISPUTED, frozen.getPayoutStatus());
        assertEquals(Duration.ofHours(72), Duration.between(frozen.getDisputedAt(), frozen.getSlaDeadlineAt()));
        tx.executeWithoutResult(t -> {
            Invoice row = current();
            row.setDisbursementUnlockAt(Instant.now().minusSeconds(100));
            row.setSlaDeadlineAt(Instant.now().minusSeconds(10));
        });
        scheduler.unlockDueInvoices();
        assertFalse(settlement.unlockIfDue(id));
        assertThrows(CustomException.class, this::checkIn);
        assertThrows(CustomException.class, this::send);
        assertThrows(CustomException.class, this::dispute);
        assertThrows(CustomException.class, () -> resolve(WAITING_CHECKIN, null));
        assertEquals(DISPUTED, current().getPayoutStatus());
        resolve(decision, decision == PARTIALLY_REFUNDED ? 1000000d : null);
        if (decision == PARTIALLY_REFUNDED) {
            assertEquals(1760000d, current().getLandlordPayoutAmount());
            assertEquals(1000000d, current().getRefundAmount());
            assertEquals(3000000d, contracts.findById(contractId).orElseThrow().getHeldDepositAmount());
        }
        if (decision == REFUNDED) assertFullRefund();
        assertTerminal(decision);
    }

    @Test void partialRefundMustBeValidWholeDongAndFeeCannotExceedRemainder() {
        fixture(0);
        pay();
        dispute();
        for (Double amount : new Double[]{null, 0d, -1d, 0.5d, 6000000d, 9000000d, Double.NaN, Double.POSITIVE_INFINITY})
            assertThrows(CustomException.class, () -> resolve(PARTIALLY_REFUNDED, amount));
        assertThrows(CustomException.class, () -> resolve(DISBURSED, 1d));
        assertThrows(CustomException.class, () -> resolve(REFUNDED, 1d));
        resolve(PARTIALLY_REFUNDED, 5999999d);
        assertEquals(0d, current().getPlatformCommissionAmount());
        assertEquals(0d, current().getLandlordPayoutAmount());
        assertEquals(1d, contracts.findById(contractId).orElseThrow().getHeldDepositAmount());
        assertTerminal(PARTIALLY_REFUNDED);
    }

    private void assertFullRefund() {
        assertEquals(6000000d, current().getRefundAmount());
        assertEquals(0d, current().getPlatformCommissionAmount());
        assertEquals(0d, current().getLandlordPayoutAmount());
        assertEquals(RequestStatus.REFUNDED, requests.findById(requestId).orElseThrow().getStatus());
        assertEquals(ContractStatus.TERMINATED, contracts.findById(contractId).orElseThrow().getStatus());
        assertThrows(CustomException.class, () -> deposits.adminRefundDeposit("admin", requestId, "Lặp"));
    }

    @Test void cancelledBeforeStartPreservesExistingSlaAndRequiresFullRefundEvenAfterStart() {
        fixture(5);
        pay();
        dispute();
        Instant deadline = current().getSlaDeadlineAt();
        cancel();
        assertTrue(current().getCancelledBeforeStart());
        assertEquals(deadline, current().getSlaDeadlineAt());
        tx.executeWithoutResult(t -> contracts.findById(contractId).orElseThrow().setStartDate(today));
        assertThrows(CustomException.class, () -> resolve(PARTIALLY_REFUNDED, 40000d));
        assertThrows(CustomException.class, () -> resolve(DISBURSED, null));
        resolve(REFUNDED, null);
        assertFullRefund();
        assertTerminal(REFUNDED);
    }

    @Test void landlordCancellationFreezesPaidFundsBeforeStart() {
        fixture(1);
        pay();
        var before = revenue.getWalletSummary();
        cancel();
        assertEquals(DISPUTED, current().getPayoutStatus());
        assertNotNull(current().getSlaDeadlineAt());
        var held = revenue.getWalletSummary();
        assertEquals((double) before.get("pendingFirstInvoiceRefund") + 6000000d, held.get("pendingFirstInvoiceRefund"));
        assertEquals((double) before.get("pendingLandlordPayoutAmount") - 2760000d, held.get("pendingLandlordPayoutAmount"));
        assertEquals((double) before.get("realizedCommissionRevenue") - 240000d, held.get("realizedCommissionRevenue"));
        assertThrows(CustomException.class, this::send);
        resolve(REFUNDED, null);
        assertFullRefund();
        var after = revenue.getWalletSummary();
        assertEquals(before.get("pendingFirstInvoiceRefund"), after.get("pendingFirstInvoiceRefund"));
        assertEquals((double) before.get("refundedFirstInvoiceAmount") + 6000000d, after.get("refundedFirstInvoiceAmount"));
    }

    @Test void cancellingAfterEarlyCheckInStillRequiresFullRefundWhilePlatformHoldsFunds() {
        fixture(2);
        pay();
        checkIn();
        assertEquals(READY_FOR_DISBURSEMENT, current().getPayoutStatus());
        cancel();
        assertThrows(CustomException.class, this::send);
        assertThrows(CustomException.class, () -> resolve(PARTIALLY_REFUNDED, 10d));
        resolve(REFUNDED, null);
        assertFullRefund();
    }

    @Test void legacyTerminatedContractRequiresManualReviewInsteadOfUnlock() {
        fixture(1);
        pay();
        tx.executeWithoutResult(t -> {
            var invoice = current();
            invoice.setPayoutStatus(PENDING);
            invoice.setDisbursementUnlockAt(null);
            invoice.getContract().setStatus(ContractStatus.TERMINATED);
        });
        scheduler.unlockDueInvoices();
        assertEquals(DISPUTED, current().getPayoutStatus());
        assertTrue(current().getCancelledBeforeStart());
        assertEquals(0d, current().getLandlordPayoutAmount());
        assertNotNull(current().getSlaDeadlineAt());
        resolve(REFUNDED, null);
        assertFullRefund();
    }

    @Test void unpaidCancellationReleasesCreditAndStopsCollection() {
        fixture(3);
        cancel();
        assertEquals(InvoiceStatus.CANCELLED, current().getStatus());
        assertNull(current().getViewingRequestId());
        assertThrows(CustomException.class, this::pay);
        assertThrows(CustomException.class, () -> tenants.tenantConfirmPayment(tenant.getId(), id));
        deposits.adminRefundDeposit("admin", requestId, "Hủy");
        assertEquals(RequestStatus.REFUNDED, requests.findById(requestId).orElseThrow().getStatus());
    }

    @Test void reportedPaymentRequiresReconciliationBeforeCancellation() {
        fixture(1);
        tenants.tenantConfirmPayment(tenant.getId(), id);
        assertThrows(CustomException.class, this::cancel);
        assertEquals(ContractStatus.ACTIVE, contracts.findById(contractId).orElseThrow().getStatus());
    }

    @Test void adminCanRecordFullRefundForNonDeliveryBeforeStart() throws Exception {
        fixture(15);
        assertTrue(tx.execute(t -> mapper.map(current()).isEarlyPaymentWarning()).booleanValue());
        pay();
        String url = "/api/admin/invoices/" + id + "/refund-before-start";
        mvc.perform(put(url).header("Authorization", auth(admin)).contentType("application/json")
                .content("{\"reason\":\"Phòng không thể bàn giao\"}")).andExpect(status().isOk());
        assertFullRefund();
        assertTerminal(REFUNDED);
        fixture(14);
        assertFalse(tx.execute(t -> mapper.map(current()).isEarlyPaymentWarning()).booleanValue());
    }

    @Test void onlyInvoiceTenantCanDisputeAndOnlyAdminCanResolve() throws Exception {
        fixture(1);
        pay();
        var other = tx.execute(t -> user(UserRole.TENANT));
        String url = "/api/v1/invoices/" + id;
        String adminUrl = "/api/admin/invoices/" + id;
        for (User actor : List.of(other, owner)) {
            mvc.perform(put(url + "/check-in").header("Authorization", auth(actor))).andExpect(status().isForbidden());
            mvc.perform(put(url + "/dispute").header("Authorization", auth(actor)).contentType("application/json")
                    .content("{\"reason\":\"test\"}")).andExpect(status().isForbidden());
        }
        mvc.perform(put(url + "/dispute").header("Authorization", auth(tenant)).contentType("application/json")
                .content("{\"reason\":\"Sai mô tả\"}")).andExpect(status().isOk());
        mvc.perform(put(adminUrl+"/disburse-landlord").header("Authorization", auth(admin))).andExpect(status().isConflict());
        for (String path : List.of("/resolve-dispute", "/refund-before-start")) {
            mvc.perform(put(adminUrl+path).header("Authorization", auth(tenant)).contentType("application/json")
                    .content("{\"reason\":\"test\"}")).andExpect(status().isForbidden());
        }
        mvc.perform(put(adminUrl+"/resolve-dispute").header("Authorization", auth(admin)).contentType("application/json")
                .content("{\"decision\":\"PARTIALLY_REFUNDED\",\"refundAmount\":500000,\"reason\":\"Đã chuyển\"}"))
                .andExpect(status().isOk());
        assertTerminal(PARTIALLY_REFUNDED);
    }

    @Autowired ra.demo.service.tenant.TenantRentalRequestService bookings;

    @Test void noFraudSanctionWithoutExplicitAdminFindingAndEndDate() {
        fixture(1);
        pay();
        dispute();
        assertThrows(CustomException.class, () -> settlement.resolve(admin.getEmail(), id, REFUNDED,
                null, "Sai", today.plusDays(1)));
        assertThrows(CustomException.class, () -> settlement.resolve(admin.getEmail(), id, DISBURSED,
                null, "Sai", today.minusDays(1)));
        resolve(DISBURSED, null);
        assertFalse(invoices.existsByContractTenantIdAndFalseClaimRestrictionThroughGreaterThanEqual(tenant.getId(), today));
        fixture(1);
        pay();
        dispute();
        settlement.resolve(admin.getEmail(), id, DISBURSED, null, "Đã xác minh gian dối", today.plusDays(1));
        assertEquals(403, assertThrows(CustomException.class,
                () -> bookings.createRequest(tenant.getEmail(), 0L, null)).getStatus());
        assertFalse(invoices.existsByContractTenantIdAndFalseClaimRestrictionThroughGreaterThanEqual(
                tenant.getId(), today.plusDays(2)));
    }

    @Test void naturalExpiryDoesNotStrandMoneyOnAShortLease() {
        fixture(-3);
        pay();
        tx.executeWithoutResult(t -> contracts.findById(contractId).orElseThrow().setStatus(ContractStatus.EXPIRED));
        assertTrue(settlement.unlockIfDue(id));
        send();
        assertTerminal(DISBURSED);
    }

    @SafeVarargs
    private final void race(Callable<Boolean>... actions) throws Exception {
        var gate = new CyclicBarrier(actions.length);
        try (var pool = Executors.newFixedThreadPool(actions.length)) {
            List<Future<Boolean>> results = new ArrayList<>();
            for (var action : actions) {
                results.add(pool.submit(() -> {
                    gate.await(10, TimeUnit.SECONDS);
                    try {
                        return action.call();
                    } catch (CustomException ex) {
                        assertEquals(409, ex.getStatus());
                        return false;
                    }
                }));
            }
            int winners = 0;
            for (var result : results) if (result.get(20, TimeUnit.SECONDS)) winners++;
            assertEquals(1, winners);
        }
    }

    @ParameterizedTest
    @ValueSource(ints = {-3, 0})
    void schedulerVsCheckInVsDisputeOnlyOneTransitionCommits(int offset) throws Exception {
        fixture(offset);
        pay();
        long before = current().getVersion();
        race(() -> settlement.unlockIfDue(id), () -> { checkIn(); return true; }, () -> { dispute(); return true; });
        var row = current();
        assertEquals(before+1, row.getVersion());
        assertTrue(row.getPayoutStatus() == READY_FOR_DISBURSEMENT || row.getPayoutStatus() == DISPUTED);
        if (offset < 0) assertEquals(READY_FOR_DISBURSEMENT, row.getPayoutStatus());
        assertEquals(row.getPayoutStatus() == DISPUTED, row.getSlaDeadlineAt() != null);
        assertNull(row.getPayoutAt());
        Long transitions = tx.execute(t -> em.createQuery("""
                select count(a) from AuditLog a where a.entityType='Invoice' and a.entityId=:id
                and a.action in ('AUTO_UNLOCK','TENANT_CHECK_IN','OPEN_DISPUTE')
                """, Long.class).setParameter("id", id).getSingleResult());
        assertEquals(1L, transitions);
    }

    @Test void twoAdminsCannotPayAndRefundTheSameDispute() throws Exception {
        fixture(0);
        pay();
        dispute();
        race(() -> { resolve(REFUNDED, null); return true; }, () -> { resolve(DISBURSED, null); return true; });
        assertTrue(Set.of(REFUNDED, DISBURSED).contains(current().getPayoutStatus()));
        assertTerminal(current().getPayoutStatus());
    }

    @Test void concurrentWebhookDeliveryOnlyAbsorbsDepositOnce() throws Exception {
        fixture(0);
        long version = current().getVersion();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var gate = new CyclicBarrier(2);
            Callable<Void> webhook = () -> { gate.await(10, TimeUnit.SECONDS); pay(); return null; };
            var one = pool.submit(webhook);
            var two = pool.submit(webhook);
            one.get(20, TimeUnit.SECONDS);
            two.get(20, TimeUnit.SECONDS);
        }
        assertEquals(version + 1, current().getVersion());
        assertEquals(WAITING_CHECKIN, current().getPayoutStatus());
        assertEquals(RequestStatus.DISBURSED, requests.findById(requestId).orElseThrow().getStatus());
    }

    @Test void staleDetachedInvoiceCannotOverwriteDispute() {
        fixture(0);
        pay();
        Invoice stale = current();
        dispute();
        stale.setPayoutStatus(READY_FOR_DISBURSEMENT);
        assertThrows(OptimisticLockingFailureException.class, () -> invoices.saveAndFlush(stale));
        assertEquals(DISPUTED, current().getPayoutStatus());
    }
}
