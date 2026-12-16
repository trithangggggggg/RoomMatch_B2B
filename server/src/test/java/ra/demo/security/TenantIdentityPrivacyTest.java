package ra.demo.security;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.Roommate;
import ra.demo.model.entity.User;
import ra.demo.model.enums.*;
import ra.demo.util.IdentityCardMask;

import java.time.LocalDate;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class TenantIdentityPrivacyTest {
    private static final String CARD = "001099123456";
    private static final String MASK = "********3456";
    private static final String CONTRACTS = "/api/v1/contracts";
    @Autowired EntityManager em;
    @Autowired MockMvc mvc;
    @Autowired JwtTokenProvider jwt;
    private User landlord, tenant;
    private Room room;

    private User user(UserRole role, String phone) {
        var account = User.builder().email(phone + "@example.org").phoneNumber(phone).password("unused")
                .fullName(role.name()).role(role).status(UserStatus.ACTIVE).ekycStatus(EkycStatus.VERIFIED)
                .bankName("vcb").bankAccountName("TEST").bankAccountNumber("1234").build();
        em.persist(account);
        return account;
    }

    @BeforeEach void setup() {
        landlord = user(UserRole.LANDLORD, "0987123011");
        tenant = user(UserRole.TENANT, "0987123012");
        tenant.setIdCardNumber(CARD);
        tenant.setIdCardDate("2021-02-03");
        tenant.setIdCardPlace("Private issuer");
        tenant.setIdCardFront("private-front");
        tenant.setIdCardBack("private-back");
        room = Room.builder().landlord(landlord).roomName("Privacy test").address("Hà Nội")
                .area(30d).price(3000000d).status(RoomStatus.DISPLAYING).build();
        em.persist(room);
    }

    private String auth(User actor) {
        return "Bearer " + jwt.generateToken(actor.getEmail());
    }

    private void noSensitiveData(ResultActions response) throws Exception {
        for (String secret : new String[]{CARD, "2021-02-03", "Private issuer", "private-front", "private-back"}) {
            response.andExpect(content().string(not(containsString(secret))));
        }
    }

    @Test void searchReturnsOnlyLastFourDigits() throws Exception {
        for (String identifier : new String[]{tenant.getEmail(), tenant.getPhoneNumber()}) {
            noSensitiveData(mvc.perform(get("/api/users/search-tenant").param("identifier", identifier)
                            .header("Authorization", auth(landlord)))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.cmnd").value(MASK))
                    .andExpect(jsonPath("$.cmndDate").doesNotExist()).andExpect(jsonPath("$.cmndPlace").doesNotExist()));
        }
    }

    private ResultActions create() throws Exception {
        return mvc.perform(post(CONTRACTS + "/landlord").header("Authorization", auth(landlord))
                .contentType("application/json").content("""
                {"roomId": %d, "tenantEmailOrPhone": "%s", "monthlyRent": 3000000, "depositAmount": 3000000,
                 "startDate":"2027-01-01","endDate":"2028-01-01",
                 "tenantCmnd":"********9999", "tenantCmndDate":"2000-01-01", "tenantCmndPlace":"fake"}
                """.formatted(room.getId(), tenant.getEmail())));
    }

    @Test void snapshotUsesProfileAndOnlyTenantAndAdminCanReadFullValues() throws Exception {
        noSensitiveData(create().andExpect(status().isOk()).andExpect(jsonPath("$.tenantCmnd").value(MASK)));
        em.flush();
        em.clear();
        Contract contract = em.createQuery("from Contract where room.id = :roomId", Contract.class)
                .setParameter("roomId", room.getId()).getSingleResult();
        assertEquals(CARD, contract.getTenantCmnd());
        assertEquals(tenant.getIdCardPlace(), contract.getTenantCmndPlace());
        String path = CONTRACTS + "/" + contract.getId();
        noSensitiveData(mvc.perform(get(CONTRACTS + "/landlord").header("Authorization", auth(landlord)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].tenantCmnd").value(MASK)));
        noSensitiveData(mvc.perform(get(path).header("Authorization", auth(landlord)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tenantCmnd").value(MASK))
                .andExpect(jsonPath("$.tenantCmndDate").doesNotExist()).andExpect(jsonPath("$.tenantCmndPlace").doesNotExist()));
        for (User actor : new User[]{tenant, user(UserRole.ADMIN, "0987123013")}) {
            mvc.perform(get(path).header("Authorization", auth(actor))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.tenantCmnd").value(CARD))
                    .andExpect(jsonPath("$.tenantCmndDate").value(tenant.getIdCardDate()))
                    .andExpect(jsonPath("$.tenantCmndPlace").value(tenant.getIdCardPlace()));
        }
        mvc.perform(get(path).header("Authorization", auth(user(UserRole.LANDLORD, "0987123014"))))
                .andExpect(status().isForbidden());
        mvc.perform(get(CONTRACTS + "/admin").header("Authorization", auth(landlord))).andExpect(status().isForbidden());
        mvc.perform(get(CONTRACTS + "/tenant").header("Authorization", auth(landlord))).andExpect(status().isForbidden());
    }

    @Test void missingProfileNumberCannotBeReplacedByLandlordInput() throws Exception {
        tenant.setIdCardNumber(null);
        create().andExpect(status().isBadRequest());
        assertEquals(0L, em.createQuery("select count(c) from Contract c where c.room = :room", Long.class)
                .setParameter("room", room).getSingleResult());
    }

    @Test void landlordReceivesMaskedRoommatesOnAddListAndNestedContract() throws Exception {
        var contract = Contract.builder().landlord(landlord).tenant(tenant).room(room).tenantCmnd(CARD)
                .startDate(LocalDate.now()).endDate(LocalDate.now().plusYears(1)).monthlyRent(room.getPrice())
                .depositAmount(3000000d).status(ContractStatus.ACTIVE).build();
        em.persist(contract);
        String path = "/api/v1/roommates/contract/" + contract.getId();
        mvc.perform(post(path).header("Authorization", auth(landlord)).contentType("application/json").content("""
                {"fullName":"Người ở cùng","cmnd":"012345678","dob":"2000-01-01","phoneNumber":"0987123015"}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.cmnd").value("*****5678"));
        em.flush();
        em.clear();
        assertEquals("012345678", em.createQuery("from Roommate where contract.id = :id", Roommate.class)
                .setParameter("id", contract.getId()).getSingleResult().getCmnd());
        mvc.perform(get(path).header("Authorization", auth(landlord))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].cmnd").value("*****5678"));
        noSensitiveData(mvc.perform(get(CONTRACTS + "/landlord").header("Authorization", auth(landlord)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].roommates[0].cmnd").value("*****5678"))
                .andExpect(content().string(not(containsString("012345678")))));
    }

    @Test void unexpectedFormatsNeverReturnTheOriginalNumber() {
        assertNull(IdentityCardMask.forDisplay(null));
        assertNull(IdentityCardMask.forDisplay(" "));
        assertEquals(MASK, IdentityCardMask.forDisplay("001 099-123.456"));
        assertEquals("********", IdentityCardMask.forDisplay("1234"));
        assertEquals("********", IdentityCardMask.forDisplay("invalid"));
    }
}
