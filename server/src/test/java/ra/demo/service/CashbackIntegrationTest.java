package ra.demo.service;

import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.admin.*;
import ra.demo.service.common.*;
import ra.demo.service.landlord.LandlordContractService;
import ra.demo.service.tenant.TenantContractService;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static ra.demo.service.common.PaymentTerms.ZONE;

@SpringBootTest(properties = "spring.datasource.url=${TROZI_TEST_CASHBACK_URL:jdbc:h2:mem:cashback;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;NON_KEYWORDS=MONTH,YEAR;LOCK_TIMEOUT=10000}")
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Transactional
class CashbackIntegrationTest {
    @Autowired EntityManager em;
    @Autowired MockMvc mvc;
    @Autowired JwtTokenProvider tokens;
    @Autowired PlatformSettingsService settings;
    @Autowired CashbackService cashback;
    @Autowired InvoiceRepository invoices;
    @Autowired TenantContractService signatures;
    @Autowired LandlordContractService drafts;
    @Autowired SettlementService escrow;
    @Autowired AdminRevenueService revenue;
    @Autowired AuditLogRepository audit;
    @Autowired TransactionTemplate tx;
    static final String URL = "/api/admin/platform-settings";
    static final AtomicInteger sequence = new AtomicInteger(920000000);
    final LocalDate start = LocalDate.now(ZONE).plusDays(3);

    private User user(UserRole role) {
        String number = String.valueOf(sequence.incrementAndGet());
        var user = User.builder().email(number+"@example.org").phoneNumber("0"+number)
                .fullName(role.name()).role(role).status(UserStatus.ACTIVE).password("unused")
                .ekycStatus(EkycStatus.VERIFIED).idCardNumber("001"+number)
                .bankName("vcb").bankAccountNumber(number).bankAccountName("TEST").build();
        em.persist(user);
        return user;
    }

    private User tenant() { return user(UserRole.TENANT); }
    private User owner() { return user(UserRole.LANDLORD); }
    private String auth(User actor) { return "Bearer " + tokens.generateToken(actor.getEmail()); }

    private void policy(boolean commercial, boolean enabled) {
        settings.update("admin", new PlatformSettingsService.Update(settings.current().getVersion(), commercial,
                enabled, new BigDecimal("0.20"), BigDecimal.valueOf(50000), BigDecimal.valueOf(150000)));
    }

    private Room room(User owner) {
        var room = Room.builder().roomName("Gift").address("HN").landlord(owner).area(30d)
                .price(2500000d).status(RoomStatus.DISPLAYING).build();
        em.persist(room);
        return room;
    }

    private Contract draft(User tenant, User owner) {
        var c = Contract.builder().tenant(tenant).landlord(owner).room(room(owner)).tenantCmnd(tenant.getIdCardNumber())
                .startDate(start).endDate(start.plusYears(1)).status(ContractStatus.PENDING_CONFIRM)
                .monthlyRent(2500000d).depositAmount(2500000d).build();
        cashback.prepareDraft(c, settings.current().isCommercialFeesEnabled());
        em.persist(c);
        return c;
    }

    private Invoice invoice(Long contractId) {
        return invoices.findById(invoices.findPlatformId(contractId).orElseThrow()).orElseThrow();
    }

    private Invoice sign(Contract contract) {
        signatures.confirmContract(contract.getTenant().getId(), contract.getId());
        return invoice(contract.getId());
    }

    @Test void adminOnlySettingsSeedOnceAndPreventLostUpdates() throws Exception {
        String admin = auth(user(UserRole.ADMIN));
        String other = auth(owner());
        mvc.perform(get(URL).header("Authorization",other)).andExpect(status().isForbidden());
        mvc.perform(get(URL+"/cashback-warnings").header("Authorization",other)).andExpect(status().isForbidden());
        mvc.perform(get(URL).header("Authorization",admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$.commercialFeesEnabled").value(false))
                .andExpect(jsonPath("$.cashbackEnabled").value(false))
                .andExpect(jsonPath("$.cashbackRateOfCommission").value(0.2))
                .andExpect(jsonPath("$.cashbackMin").value(50000))
                .andExpect(jsonPath("$.cashbackMax").value(150000));
        var input = """
                {"version":%d,"commercialFeesEnabled":true,"cashbackEnabled":true,
                 "cashbackRateOfCommission":0.1555,"cashbackMin":40000,"cashbackMax":120000}
                """.formatted(settings.current().getVersion());
        mvc.perform(put(URL).header("Authorization",other).contentType("application/json").content(input))
                .andExpect(status().isForbidden());
        mvc.perform(put(URL).header("Authorization",admin).contentType("application/json").content(input))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cashbackEnabled").value(true));
        settings.run();
        em.clear();
        assertEquals(77750, sign(draft(tenant(),owner())).getTenantCashbackAmount());
        mvc.perform(put(URL).header("Authorization",admin).contentType("application/json").content(input))
                .andExpect(status().isConflict());
    }

    @ParameterizedTest
    @CsvSource({"false,0.20,50000,150000","true,0,100,200","true,1.1,100,200","true,0.12345,100,200",
                "true,0.1,-1,200","true,0.2,200,100","true,0.1,100.5,200"})
    void invalidPolicyRejected(boolean commercial, BigDecimal rate, BigDecimal min, BigDecimal max) {
        var request = new PlatformSettingsService.Update(settings.current().getVersion(), commercial, true, rate, min, max);
        assertThrows(CustomException.class, () -> settings.update("admin",request));
    }

    @Test void betaDraftStaysBetaAndTurningOffGiftKeepsCommercialFees() {
        var beta = draft(tenant(),owner());
        policy(true,true);
        var commercial = draft(tenant(),owner());
        var old = sign(beta);
        assertEquals(0,old.getTenantCashbackAmount());
        assertEquals(.08,old.getPlatformCommissionRate());
        policy(true,false);
        var noGift = sign(commercial);
        assertEquals(.20,noGift.getPlatformCommissionRate());
        assertEquals(0,noGift.getTenantCashbackAmount());
        policy(true,true);
        assertEquals(5000000d,noGift.getTotalAmount());
        assertThrows(CustomException.class, () -> cashback.prepareDraft(new Contract(),false));
    }

    @ParameterizedTest
    @CsvSource({"3,0.10","6,0.15","9,0.18","12,0.20","24,0.25"})
    void commercialSchedule(int months,double rate) {
        assertEquals(rate, PaymentTerms.rate(start,start.plusMonths(months),true));
    }

    @ParameterizedTest
    @CsvSource({"100000,80,0","500000,80,50000","2500000,80,100000","5000000,80,150000",
                "2500000,90,90000","2500015,80,100001"})
    void giftUsesActualCommissionAndClampsAtConfiguredBounds(double rent,int score,long expected) {
        policy(true,true);
        var c = draft(tenant(),owner());
        c.getLandlord().setReputationScore(score);
        c.setMonthlyRent(rent);
        var i = sign(c);
        assertEquals(expected,i.getTenantCashbackAmount());
        assertEquals(rent+2500000d-expected,i.getTotalAmount());
        assertEquals(Math.max(0d, rent-i.getPlatformCommissionAmount()),i.getLandlordPayoutAmount());
        assertEquals(i.grossAmount(),i.getNetPlatformRevenue()+i.getLandlordPayoutAmount()+2500000d);
        var other = Invoice.builder().contract(c).paymentRecipient("LANDLORD").totalAmount(500000d).build();
        cashback.apply(other);
        assertEquals(0, other.getTenantCashbackAmount());
    }

    @Test void creditAndGiftDeductedOnceAcrossWebhookWalletAndPayout() throws Exception {
        policy(true,true);
        var tenant = tenant();
        var c = draft(tenant,owner());
        var credit = RentalRequest.builder().tenant(tenant).room(c.getRoom())
                .depositAmount(50000d).status(RequestStatus.DEPOSIT_CONFIRMED).build();
        em.persist(credit);
        var i = sign(c);
        assertEquals(4850000d,i.getTotalAmount());
        assertEquals(2000000d,i.getLandlordPayoutAmount());
        policy(false,false);
        escrow.confirm("webhook",i.getId(),4849999d);
        assertEquals(InvoiceStatus.UNPAID,i.getStatus());
        escrow.confirm("webhook",i.getId(),4850000d);
        escrow.confirm("webhook",i.getId(),4850000d);
        assertEquals(RequestStatus.DISBURSED,credit.getStatus());
        escrow.checkIn(tenant.getId(),i.getId());
        escrow.disburse("admin",i.getId());
        assertEquals(PayoutStatus.DISBURSED,i.getPayoutStatus());
        assertEquals(2000000d,i.getLandlordPayoutAmount());
        mvc.perform(get("/api/v1/invoices/tenant").header("Authorization",auth(tenant))).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].tenantCashbackAmount").value(100000))
                .andExpect(jsonPath("$.content[0].totalAmount").value(4850000d))
                .andExpect(jsonPath("$.content[0].cashbackCardHash").doesNotExist());
        var wallet = revenue.getWalletSummary();
        assertEquals(500000d,wallet.get("grossCommissionAmount"));
        assertEquals(100000d,wallet.get("tenantCashbackAmount"));
        assertEquals(400000d,wallet.get("realizedCommissionRevenue"));
        assertEquals(2000000d,wallet.get("disbursedLandlordPayoutAmount"));
        assertEquals(2500000d,wallet.get("holdingContractDepositAmount"));
        mvc.perform(get("/api/admin/revenue/analytics").param("year",""+i.getPaidAt().getYear())
                .header("Authorization",auth(user(UserRole.ADMIN)))).andExpect(status().isOk())
                .andExpect(jsonPath("$.netPlatformRevenue").value(400000d))
                .andExpect(jsonPath("$.monthlyBreakdown["+(i.getPaidAt().getMonthValue()-1)+"].commissionAmount").value(400000d));
    }

    @ParameterizedTest
    @CsvSource({"100000,1900000,400000,2500000","4899999,0,0,1","4900000,0,0,0"})
    void disputeConservesActualFunds(double refund,double payout,double revenueAfter,double heldAfter) {
        policy(true,true);
        var i = sign(draft(tenant(),owner()));
        escrow.confirm("admin",i.getId(),i.getTotalAmount());
        escrow.dispute(i.getContract().getTenant().getId(),i.getId(),"Không giao phòng");
        boolean full = refund == 4900000d;
        escrow.resolve("admin",i.getId(),full ? PayoutStatus.REFUNDED : PayoutStatus.PARTIALLY_REFUNDED,
                full ? null : refund,"Đối soát",null);
        assertEquals(payout,i.getLandlordPayoutAmount());
        assertEquals(revenueAfter,i.getNetPlatformRevenue());
        assertEquals(heldAfter,i.getContract().getHeldDepositAmount());
        assertEquals(i.grossAmount(),i.getNetPlatformRevenue()+i.getLandlordPayoutAmount()+i.getRefundAmount()+heldAfter);
        assertEquals(revenueAfter,revenue.getWalletSummary().get("netPlatformRevenue"));
    }

    @Test void cancellationReleasesUnusedGiftAndRefundOnlyReturnsMoneyActuallyPaid() {
        policy(true,true);
        var tenant = tenant();
        var owner = owner();
        var first = sign(draft(tenant,owner));
        drafts.terminateContract(owner.getId(),first.getContract().getId());
        assertEquals(0,first.getNetPlatformRevenue());
        var second = sign(draft(tenant,owner));
        assertEquals(100000,second.getTenantCashbackAmount());
        escrow.confirm("admin",second.getId(),second.getTotalAmount());
        drafts.terminateContract(owner.getId(),second.getContract().getId());
        assertEquals(0,second.getNetPlatformRevenue());
        escrow.refundBeforeStart("admin",second.getId(),"Hủy sớm");
        assertEquals(4900000d,second.getRefundAmount());
        assertEquals(0d,revenue.getWalletSummary().get("tenantCashbackAmount"));
        assertEquals(100000,sign(draft(tenant,owner)).getTenantCashbackAmount());
    }

    @Test void limitUsesAccountAndOriginalHashEvenIfIdentityMovesToAnotherAccount() {
        policy(true,true);
        var tenant = tenant();
        String oldCard = tenant.getIdCardNumber();
        var first = sign(draft(tenant,owner()));
        assertEquals(100000,first.getTenantCashbackAmount());
        assertTrue(first.getCashbackEligibleAt().isAfter(ZonedDateTime.now(ZONE).plusMonths(6).minusMinutes(1).toInstant()));
        tenant.setIdCardNumber("001111111111");
        em.flush();
        assertEquals(0,sign(draft(tenant,owner())).getTenantCashbackAmount());
        var other = tenant();
        other.setIdCardNumber(oldCard);
        em.flush();
        assertEquals(0,sign(draft(other,owner())).getTenantCashbackAmount());
        var boundary = Instant.parse("2027-06-30T10:00:00Z");
        first.setCashbackEligibleAt(boundary);
        assertTrue(invoices.hasRecentCashback(other.getId(),other.getIdCardHash(),boundary.minusSeconds(1)));
        assertFalse(invoices.hasRecentCashback(other.getId(),other.getIdCardHash(),boundary));
        first.setCashbackEligibleAt(Instant.now().minusSeconds(5));
        assertEquals(100000,sign(draft(other,owner())).getTenantCashbackAmount());
    }

    @ParameterizedTest
    @ValueSource(strings={"card","phone","bank","snapshot","missing"})
    void overlapSuppressesGiftButNotLeaseAndLogsNoIdentifiers(String signal) {
        policy(true,true);
        var tenant = tenant();
        var owner = owner();
        switch (signal) {
            case "card" -> {
                tenant.setIdCardNumber(owner.getIdCardNumber());
                // PostgreSQL enforces verified identities before a lease can ever be drafted.
                // H2 has no partial unique index and exercises the fallback in the service.
                String database = em.unwrap(org.hibernate.Session.class)
                        .doReturningWork(connection -> connection.getMetaData().getDatabaseProductName());
                if ("PostgreSQL".equals(database)) {
                    var conflict = assertThrows(org.hibernate.exception.ConstraintViolationException.class, em::flush);
                    assertEquals("23505", conflict.getSQLState());
                    assertEquals("uq_users_active_verified_id_card", conflict.getConstraintName());
                    return;
                }
            }
            case "phone" -> tenant.setPhoneNumber("+84"+owner.getPhoneNumber().substring(1));
            case "bank" -> { tenant.setBankName("Vietcombank"); tenant.setBankAccountNumber(owner.getBankAccountNumber()+" "); }
            case "missing" -> tenant.setIdCardNumber(null);
        }
        em.flush();
        var c = draft(tenant,owner);
        if ("snapshot".equals(signal)) c.setLandlordCmnd(tenant.getIdCardNumber());
        var i = sign(c);
        assertEquals(ContractStatus.ACTIVE,c.getStatus());
        assertEquals(0,i.getTenantCashbackAmount());
        var log = audit.findFirstByEntityTypeAndEntityIdAndActionOrderByIdDesc("Contract",c.getId(),"CASHBACK_BLOCKED").orElseThrow();
        assertFalse(log.getDetails().contains(owner.getBankAccountNumber()));
        assertFalse(log.getDetails().contains(owner.getIdCardNumber()));
        assertFalse(log.getDetails().contains(owner.getPhoneNumber()));
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void bankOverlapAtEitherStageIsEnoughToBlockGift(boolean sameAtDraft) {
        policy(true,true);
        var owner = owner();
        var tenant = tenant();
        String different = tenant.getBankAccountNumber();
        String shared = owner.getBankAccountNumber();
        tenant.setBankAccountNumber(sameAtDraft ? shared : different);
        var c = draft(tenant,owner);
        tenant.setBankAccountNumber(sameAtDraft ? different : shared);
        em.flush();
        em.clear();
        var i = sign(em.find(Contract.class, c.getId()));
        assertEquals(0, i.getTenantCashbackAmount());
        assertNull(i.getContract().getDraftingOverlap());
        var log = audit.findFirstByEntityTypeAndEntityIdAndActionOrderByIdDesc("Contract",c.getId(),"CASHBACK_BLOCKED").orElseThrow();
        assertTrue(log.getDetails().contains("Trùng tài khoản ngân hàng"));
        assertFalse(log.getDetails().contains(shared));
    }

    @Test
    void uploadedAgreementIsPrivateAndRequiresBothSignatures() throws Exception {
        policy(true,true);
        var client = tenant();
        var landlord = owner();
        var room = room(landlord);
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(160, 200, 1), "jpeg", bytes);
        String page = java.util.Base64.getEncoder().encodeToString(bytes.toByteArray());
        String ink = "10,20 20,50 30,60 45,70 100,10";
        var payload = """
            {"roomId":%d,"tenantEmailOrPhone":"%s","startDate":"%s","endDate":"%s",
             "depositAmount":2500000,"monthlyRent":2500000,"commercialFeesEnabled":true,
             "documentStyle":"modern","documentTitle":"Test","documentPages":["%s"],"landlordInk":"%s"}
            """.formatted(room.getId(),client.getEmail(),start,start.plusYears(1),page,ink);
        mvc.perform(post("/api/v1/contracts/landlord").header("Authorization",auth(landlord))
                .contentType("application/json").content(payload)).andExpect(status().isOk());
        em.flush();
        Contract c = em.createQuery("from Contract c where c.room=:room",Contract.class)
                .setParameter("room",room).getSingleResult();
        String path = "/api/v1/contracts/" + c.getId();
        var adminToken = auth(user(UserRole.ADMIN));
        mvc.perform(patch("/api/v1/contracts/admin/" + c.getId() + "/notes").header("Authorization", adminToken)
                .contentType("application/json").content("{\"notes\":\"private\"}")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/contracts/admin").param("status", "PENDING_CONFIRM")
                .param("search", c.getId().toString()).header("Authorization", adminToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].notes").value("private"))
                .andExpect(jsonPath("$.content[0].landlordInk").doesNotExist())
                .andExpect(jsonPath("$.content[0].tenantCmnd").doesNotExist());
        mvc.perform(get(path).header("Authorization",auth(tenant()))).andExpect(status().isForbidden());
        mvc.perform(get(path).header("Authorization",auth(client))).andExpect(status().isOk())
                .andExpect(jsonPath("$.notes").doesNotExist())
                .andExpect(jsonPath("$.documentPages[0]").isNotEmpty()).andExpect(jsonPath("$.landlordInk").value(ink));
        String confirm = "/api/v1/contracts/tenant/" + c.getId() + "/confirm";
        mvc.perform(put(confirm).header("Authorization",auth(client))).andExpect(status().isBadRequest());
        mvc.perform(put(confirm).header("Authorization",auth(client)).contentType("application/json")
                .content("{\"ink\":\"" + ink + "\"}")).andExpect(status().isOk());
        assertEquals(ink,c.getTenantInk());
        assertNotNull(c.getTenantSignedAt());
    }

    @ParameterizedTest
    @ValueSource(strings={"device","ip","different"})
    void compareCreateAndSignRequestsWithoutExposingRawSignals(String match) throws Exception {
        policy(true,true);
        var tenant = tenant();
        var owner = owner();
        var room = room(owner);
        String device = "a".repeat(32);
        String ip = "192.0.2.2";
        var payload = """
                {"roomId":%d,"tenantEmailOrPhone":"%s","startDate":"%s","endDate":"%s",
                 "depositAmount":2500000,"monthlyRent":2500000,"commercialFeesEnabled":true}
                """.formatted(room.getId(),tenant.getEmail(),start,start.plusYears(1));
        mvc.perform(post("/api/v1/contracts/landlord").header("Authorization",auth(owner))
                .with(r->{r.setRemoteAddr(ip); return r;}).header("X-RoomMatch-Device",device)
                .contentType("application/json").content(payload)).andExpect(status().isOk())
                .andExpect(jsonPath("$.commercialFeesEnabled").value(true))
                .andExpect(jsonPath("$.draftingIpHash").doesNotExist());
        Contract c = em.createQuery("from Contract c where c.room=:room",Contract.class)
                .setParameter("room",room).getSingleResult();
        assertEquals(64,c.getDraftingDeviceHash().length());
        assertNotEquals(ip,c.getDraftingIpHash());
        mvc.perform(put("/api/v1/contracts/tenant/"+c.getId()+"/confirm").header("Authorization",auth(tenant))
                .with(r->{r.setRemoteAddr("ip".equals(match) ? ip : "192.0.2.3"); return r;})
                .header("X-Forwarded-For",ip).header("X-RoomMatch-Device","device".equals(match)?device:"b".repeat(32)))
                .andExpect(status().isOk());
        assertNull(c.getDraftingIpHash());
        assertNull(c.getDraftingDeviceHash());
        boolean allowed = "different".equals(match);
        assertEquals(allowed ? 100000 : 0,invoice(c.getId()).getTenantCashbackAmount());
        if (!allowed) {
            var result = mvc.perform(get(URL+"/cashback-warnings").header("Authorization",auth(user(UserRole.ADMIN))))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].entityId").value(c.getId()))
                    .andReturn().getResponse().getContentAsString();
            assertFalse(result.contains(device));
            assertFalse(result.contains(ip));
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void twoConcurrentSignaturesReserveOnlyOneGift() throws Exception {
        long[] ids = tx.execute(status -> {
            policy(true,true);
            var tenant = tenant();
            return new long[]{tenant.getId(),draft(tenant,owner()).getId(),draft(tenant,owner()).getId()};
        });
        var gate = new CyclicBarrier(2);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Long> first = () -> signTogether(ids[0],ids[1],gate);
            Callable<Long> second = () -> signTogether(ids[0],ids[2],gate);
            var a = pool.submit(first);
            var b = pool.submit(second);
            assertEquals(100000L, a.get(20,TimeUnit.SECONDS) + b.get(20,TimeUnit.SECONDS));
        } finally {
            tx.executeWithoutResult(s -> policy(false,false));
        }
    }

    private long signTogether(long tenantId,long contractId,CyclicBarrier gate) throws Exception {
        gate.await(5,TimeUnit.SECONDS);
        signatures.confirmContract(tenantId,contractId);
        return invoice(contractId).getTenantCashbackAmount();
    }
}
