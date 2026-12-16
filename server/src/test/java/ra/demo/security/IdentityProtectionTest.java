package ra.demo.security;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.config.IdentityMigration;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.*;
import ra.demo.service.RefreshTokenService;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class IdentityProtectionTest {
    @Autowired EntityManager em;
    @Autowired JdbcTemplate jdbc;
    @Autowired IdentityMigration migration;
    @Autowired IdentityCrypto crypto;
    @Autowired UserService users;
    @Autowired IdentityService identities;
    @Autowired ra.demo.service.admin.SettlementService settlement;
    @Autowired ra.demo.service.admin.AdminRevenueService revenue;
    @Autowired BlacklistedIdentityRepository blacklist;
    @Autowired RefreshTokenService refresh;
    @Autowired JwtTokenProvider jwt;
    @Autowired MockMvc mvc;
    @MockitoBean UploadService uploads;

    private static final String CARD = "001099123456";
    private static final String ACCOUNT = "0008123456";
    private User admin, owner, applicant;
    private int seq;

    private User user(UserRole role) {
        String phone = "097250000" + ++seq;
        User user = User.builder().fullName(role.name()).email(phone+"@example.org").phoneNumber(phone)
                .role(role).password("unused").status(UserStatus.ACTIVE).build();
        em.persist(user);
        return user;
    }

    @BeforeEach void setup() {
        admin = user(UserRole.ADMIN);
        owner = user(UserRole.LANDLORD);
        applicant = user(UserRole.LANDLORD);
        owner.setIdCardNumber(CARD);
        owner.setEkycStatus(EkycStatus.VERIFIED);
        owner.setBankName("vcb");
        owner.setBankAccountNumber(ACCOUNT);
        em.flush();
    }

    private String bearer(User u) { return "Bearer " + jwt.generateToken(u.getEmail()); }
    private void pending(String card) {
        applicant.setEkycStatus(EkycStatus.PENDING);
        applicant.setIdCardFront("front");
        applicant.setIdCardBack("back");
        applicant.setIdCardNumber(card);
        em.flush();
    }
    private void verifyApplicant() { users.reviewEkyc(admin.getEmail(), applicant.getId(), "VERIFIED"); }
    private void ban() { identities.ban(admin.getEmail(), owner.getId(), "Đã đối chiếu vi phạm"); }
    private String stored(Long id) {
        return jdbc.queryForObject("select id_card_number from users where id=?", String.class, id);
    }

    @Test void keyedHashSeparatesIdentityTypesAndBanksAndPreservesLeadingZeros() {
        assertThrows(IllegalStateException.class, () -> new IdentityCrypto(""));
        assertEquals(crypto.cardHash(CARD), crypto.cardHash("001.099 123-456"));
        assertTrue(crypto.cardHash(CARD).matches("[a-f0-9]{64}"));
        assertNotEquals(crypto.cardHash(CARD), crypto.bankHash("VCB", CARD));
        assertNotEquals(crypto.bankHash("vcb", ACCOUNT), crypto.bankHash("mb", ACCOUNT));
        assertNotEquals(crypto.bankHash("vcb", ACCOUNT), crypto.bankHash("vcb", "8123456"));
        assertEquals(crypto.bankHash("VCB", ACCOUNT), crypto.bankHash(" Vietcombank ", "0008-123 456"));
        var other = new IdentityCrypto("independent-test-only-identity-secret");
        assertNotEquals(other.cardHash(CARD), crypto.cardHash(CARD));
        assertThrows(IllegalStateException.class, () -> other.decrypt(crypto.encrypt(CARD)));
    }

    @Test void encryptedColumnAndHashFollowUpdatesAndCiphertextIsAuthenticated() throws Exception {
        String value = stored(owner.getId());
        assertTrue(value.startsWith("gcm1:"));
        assertFalse(value.contains(CARD));
        assertNotEquals(value, crypto.encrypt(CARD));
        assertThrows(IllegalStateException.class, () -> crypto.decrypt(value.substring(0, 10)
                + (value.charAt(10) == 'A' ? "B" : "A") + value.substring(11)));
        em.clear();
        var read = em.find(User.class, owner.getId());
        assertEquals(CARD, read.getIdCardNumber());
        assertEquals(crypto.cardHash(CARD), read.getIdCardHash());
        mvc.perform(get("/api/users/profile").header("Authorization", bearer(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.idCardHash").doesNotExist());
    }

    @Test void legacyBackfillIsEncryptedAndIdempotent() {
        jdbc.update("update users set id_card_number=?,id_card_hash=null where id=?", "123456789", applicant.getId());
        migration.backfill();
        var encrypted = stored(applicant.getId());
        migration.backfill();
        assertEquals(encrypted, stored(applicant.getId()));
        assertEquals("123456789", crypto.decrypt(encrypted));
        assertEquals(crypto.cardHash("123456789"), jdbc.queryForObject("select id_card_hash from users where id=?", String.class, applicant.getId()));
    }

    @Test void duplicateActiveVerifiedRejectedAtSubmissionAndAtApproval() {
        var file = new MockMultipartFile("file","f.jpg","image/jpeg",new byte[]{1,2,3});
        assertThrows(CustomException.class, () -> users.submitEkyc(applicant.getEmail(), file, file, "001.099.123.456"));
        verifyNoInteractions(uploads);
        pending(CARD);
        assertThrows(CustomException.class, this::verifyApplicant);
        assertEquals(EkycStatus.PENDING, applicant.getEkycStatus());
    }

    @ParameterizedTest
    @EnumSource(value = UserStatus.class, names = {"LOCKED", "SOFT_DELETED", "PENDING"})
    void onlyActiveVerifiedAccountsReserveAnId(UserStatus inactive) {
        owner.setStatus(inactive);
        pending(CARD);
        verifyApplicant();
        assertNotNull(applicant.getEkycVerifiedAt());
        assertThrows(CustomException.class, () -> identities.changeStatus(admin.getEmail(),owner.getId(),UserStatus.ACTIVE));
    }

    @Test void twoPhotosAreSufficientWithoutSelfieAndOtherPendingRecordsDoNotBlock() throws Exception {
        owner.setEkycStatus(EkycStatus.PENDING);
        when(uploads.uploadImage(any())).thenReturn("front", "back");
        byte[] bytes = {(byte) 0xff,(byte) 0xd8,(byte) 0xff, 1};
        mvc.perform(multipart("/api/users/ekyc/submit")
                .file(new MockMultipartFile("idCardFront","f.jpg","image/jpeg",bytes))
                .file(new MockMultipartFile("idCardBack","b.jpg","image/jpeg",bytes))
                .param("idCardNumber", CARD).header("Authorization",bearer(applicant)))
                .andExpect(status().isOk());
        verify(uploads, times(2)).uploadImage(any());
        verifyApplicant();
        assertEquals(EkycStatus.VERIFIED, applicant.getEkycStatus());
        assertEquals(crypto.cardHash(CARD),applicant.getIdCardHash());
    }

    @Test void adminBanHidesAllRoomsRevokesTokensAndOnlyReturnsMaskedEntries() throws Exception {
        for (var state : new RoomStatus[]{RoomStatus.DISPLAYING, RoomStatus.RENTED, RoomStatus.DRAFT}) {
            em.persist(Room.builder().roomName("Test").address("HN").landlord(owner).status(state).area(22d).price(100d).build());
        }
        var token = refresh.createRefreshToken(owner.getId()).getToken();
        String path = "/api/admin/users/"+owner.getId()+"/ban-identity";
        mvc.perform(post(path).contentType("application/json").content("{\"reason\":\"Xác minh xong\"}")
                .header("Authorization",bearer(admin))).andExpect(status().isOk());
        assertEquals(UserStatus.LOCKED, owner.getStatus());
        assertTrue(refresh.findByToken(token).isEmpty());
        assertEquals(3L, em.createQuery("select count(r) from Room r where r.landlord=:u and r.status='INACTIVE'", Long.class)
                .setParameter("u", owner).getSingleResult());
        assertEquals(2, blacklist.count());
        assertTrue(blacklist.existsByIdentityHash(crypto.bankHash("vcb", ACCOUNT)));
        assertTrue(blacklist.existsByIdentityHash(crypto.cardHash(CARD)));
        String json = mvc.perform(get("/api/admin/blacklist").header("Authorization",bearer(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].identityHash").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        assertFalse(json.contains(CARD) || json.contains(ACCOUNT) || json.contains(crypto.cardHash(CARD)));
        assertTrue(json.contains("****"));
        var entries = blacklist.findAll();
        identities.remove(admin.getEmail(), entries.getFirst().getId());
        assertThrows(CustomException.class, () -> identities.changeStatus(admin.getEmail(),owner.getId(),UserStatus.ACTIVE));
        mvc.perform(delete("/api/admin/blacklist/"+entries.getLast().getId()).header("Authorization",bearer(admin)))
                .andExpect(status().isOk());
        identities.changeStatus(admin.getEmail(),owner.getId(),UserStatus.ACTIVE);
        assertEquals(3L, em.createQuery("select count(a) from AuditLog a where a.action in ('BAN_IDENTITY','UNBAN_IDENTITY')", Long.class).getSingleResult());
    }

    @Test void blacklistAdministrationIsNotAvailableToLandlords() throws Exception {
        String token = bearer(applicant);
        mvc.perform(get("/api/admin/blacklist").header("Authorization", token)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/blacklist/1").header("Authorization", token)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/users/"+owner.getId()+"/ban-identity").header("Authorization", token)
                .contentType("application/json").content("{\"reason\":\"test\"}")).andExpect(status().isForbidden());
        assertThrows(CustomException.class, () -> identities.ban(admin.getEmail(), admin.getId(), "test"));
        assertThrows(CustomException.class, () -> identities.ban(admin.getEmail(), owner.getId(), "lý do " + CARD));
        assertEquals(0L, blacklist.count());
    }

    @Test void bannedCardCannotBeVerifiedAfterOwnerIsLocked() {
        ban();
        pending(CARD);
        assertThrows(CustomException.class, this::verifyApplicant);
        assertEquals(EkycStatus.PENDING, applicant.getEkycStatus());
    }

    @Test void preexistingSharedBankCannotReceiveMoneyAndAdminWalletSuppressesAccount() {
        applicant.setBankName("Vietcombank");
        applicant.setBankAccountNumber(ACCOUNT);
        var tenant = user(UserRole.TENANT);
        var room = Room.builder().landlord(applicant).status(RoomStatus.RENTED)
                .roomName("Test").address("HN").area(30d).price(3000000d).build();
        em.persist(room);
        var today = java.time.LocalDate.now();
        var contract = Contract.builder().room(room).tenant(tenant).landlord(applicant).startDate(today)
                .endDate(today.plusYears(1)).monthlyRent(room.getPrice()).depositAmount(0d).status(ContractStatus.ACTIVE).build();
        em.persist(contract);
        var invoice = Invoice.builder().contract(contract).status(InvoiceStatus.PAID).dueDate(today)
                .year(today.getYear()).month(today.getMonthValue()).build();
        PaymentTerms.firstInvoice(invoice, null, 50000);
        invoice.setPayoutStatus(PayoutStatus.READY_FOR_DISBURSEMENT);
        em.persist(invoice);
        ban();
        var rows = (java.util.List<?>) revenue.getWalletSummary().get("firstInvoices");
        var response = (ra.demo.model.dto.response.InvoiceResponse) rows.getFirst();
        assertTrue(response.isPayoutBlocked());
        assertNull(response.getLandlordBankAccount());
        assertThrows(CustomException.class, () -> settlement.disburse(admin.getEmail(),invoice.getId()));
        assertEquals(PayoutStatus.READY_FOR_DISBURSEMENT, invoice.getPayoutStatus());
    }

    @Test void bannedBankBlocksBothUpdateRoutesAndPendingEkyc() throws Exception {
        pending("123456789");
        applicant.setBankName("Vietcombank");
        applicant.setBankAccountNumber(ACCOUNT);
        ban();
        assertThrows(CustomException.class, this::verifyApplicant);
        String body = "{\"fullName\":\"Test\",\"phoneNumber\":\""+applicant.getPhoneNumber()
                +"\",\"bankName\":\"VCB\",\"bankAccountNumber\":\""+ACCOUNT+"\",\"bankAccountName\":\"TEST\"}";
        for (String path : new String[]{"/api/users/profile", "/api/users/profile/bank"}) {
            mvc.perform(put(path).header("Authorization", bearer(applicant)).contentType("application/json").content(body))
                    .andExpect(status().isConflict());
        }
    }
}
