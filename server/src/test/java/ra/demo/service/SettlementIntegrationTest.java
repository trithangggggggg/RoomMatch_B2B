package ra.demo.service;

import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.security.JwtTokenProvider;
import ra.demo.service.tenant.TenantContractService;
import ra.demo.service.tenant.TenantRentalRequestService;
import ra.demo.service.tenant.TenantInvoiceService;
import ra.demo.service.admin.AdminRentalRequestService;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SettlementIntegrationTest {
    @Autowired EntityManager em;
    @Autowired TenantContractService contracts;
    @Autowired TenantRentalRequestService viewing;
    @Autowired AdminRentalRequestService deposits;
    @Autowired TenantInvoiceService invoices;
    @Autowired JwtTokenProvider tokens;
    @Autowired MockMvc mvc;

    private User user(UserRole role, String phone) {
        User u = User.builder().email(phone+"@example.org").phoneNumber(phone).password("unused").fullName(role.name())
                .bankName("vcb").bankAccountName("TEST").bankAccountNumber("1234").role(role).status(UserStatus.ACTIVE).build();
        em.persist(u);
        return u;
    }

    @Test void depositThroughDisbursement() throws Exception {
        User tenant = user(UserRole.TENANT,"0970011101");
        User owner = user(UserRole.LANDLORD,"0970011102");
        User admin = user(UserRole.ADMIN,"0970011103");
        Room room = Room.builder().landlord(owner).roomName("Test payment").address("HN").area(30d)
                .price(3000000d).status(RoomStatus.DISPLAYING).build();
        em.persist(room);
        RentalRequest request = RentalRequest.builder().room(room).tenant(tenant).status(RequestStatus.ACCEPTED).build();
        em.persist(request);
        viewing.tenantConfirmDeposit(tenant.getEmail(),request.getId());
        assertEquals(50000d,request.getDepositAmount());
        deposits.receiveDeposit(request.getId(),49999);
        assertEquals(RequestStatus.DEPOSIT_SUBMITTED, request.getStatus());
        deposits.receiveDeposit(request.getId(),50000);
        deposits.receiveDeposit(request.getId(),50000);
        assertEquals(RoomStatus.TEMPORARILY_HIDDEN,room.getStatus());
        Contract contract = Contract.builder().room(room).tenant(tenant).landlord(owner)
                .monthlyRent(room.getPrice()).depositAmount(3000000d).startDate(LocalDate.now())
                .endDate(LocalDate.now().plusMonths(12)).status(ContractStatus.PENDING_CONFIRM).build();
        em.persist(contract);
        contracts.confirmContract(tenant.getId(),contract.getId());
        Invoice first = em.createQuery("from Invoice i where i.contract=:c",Invoice.class).setParameter("c",contract).getSingleResult();
        assertEquals(5950000d,first.getTotalAmount());
        assertEquals(2760000d,first.getLandlordPayoutAmount());
        invoices.tenantConfirmPayment(tenant.getId(),first.getId());
        String auth = "Bearer "+tokens.generateToken(admin.getEmail());
        String url = "/api/admin/invoices/"+first.getId();
        mvc.perform(put(url+"/confirm-platform-payment").header("Authorization",auth)).andExpect(status().isOk());
        em.flush();
        assertEquals(RequestStatus.DISBURSED,request.getStatus());
        mvc.perform(get("/api/admin/wallet").header("Authorization",auth)).andExpect(status().isOk())
                .andExpect(jsonPath("$.realizedCommissionRevenue").value(240000d))
                .andExpect(jsonPath("$.pendingLandlordPayoutAmount").value(2760000d))
                .andExpect(jsonPath("$.holdingContractDepositAmount").value(3000000d))
                .andExpect(jsonPath("$.firstInvoices[0].paymentRecipient").value("PLATFORM"))
                .andExpect(jsonPath("$.firstInvoices[0].isFirstInvoice").value(true));
        assertEquals(PayoutStatus.WAITING_CHECKIN,first.getPayoutStatus());
        mvc.perform(put("/api/v1/invoices/"+first.getId()+"/check-in")
                .header("Authorization","Bearer "+tokens.generateToken(tenant.getEmail()))).andExpect(status().isOk());
        assertEquals(PayoutStatus.READY_FOR_DISBURSEMENT,first.getPayoutStatus());
        mvc.perform(put(url+"/disburse-landlord").header("Authorization",auth)).andExpect(status().isOk());
        assertEquals(PayoutStatus.DISBURSED,first.getPayoutStatus());
    }
}
