package ra.demo.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import ra.demo.controller.SepayWebhookController;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.admin.SettlementService;
import ra.demo.service.common.*;
import ra.demo.service.impl.admin.AdminRentalRequestServiceImpl;
import ra.demo.service.impl.landlord.LandlordInvoiceServiceImpl;
import java.time.LocalDate;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentFlowTest {
    @Mock InvoiceRepository invoices;
    @Mock RentalRequestRepository requests;
    @Mock ContractRepository contracts;
    @Mock RoomRepository rooms;
    @Mock UserRepository users;
    @Mock NotificationService notifications;
    @Mock AuditLogService audit;
    @Mock ReputationService reputation;
    @Mock IdentityService identities;
    @InjectMocks AdminRentalRequestServiceImpl deposits;
    @InjectMocks LandlordInvoiceServiceImpl landlord;
    @InjectMocks SettlementService settlement;

    @ParameterizedTest
    @CsvSource({"3,.05","6,.06","9,.07","12,.08","24,.10"})
    void tiers(int months, double rate) {
        var start = LocalDate.of(2026,1,1);
        var contract = Contract.builder().monthlyRent(3000011d).depositAmount(2000000d)
                .startDate(start).endDate(start.plusMonths(months)).build();
        for (double amount : new double[]{0,50000,500000}) {
            var invoice = Invoice.builder().contract(contract).build();
            var request = amount == 0 ? null : RentalRequest.builder().depositAmount(amount).build();
            PaymentTerms.firstInvoice(invoice,request,50000);
            assertEquals(rate,invoice.getPlatformCommissionRate());
            assertEquals(5000011-amount,invoice.getTotalAmount());
            assertEquals((double)Math.round(rate*3000011),invoice.getPlatformCommissionAmount());
            assertEquals(invoice.getTotalAmount()+invoice.getViewingDepositCredit(),
                    invoice.getPlatformCommissionAmount()+invoice.getLandlordPayoutAmount()+contract.getDepositAmount());
        }
    }

    @Test void roundingAndMissingBank() {
        var d = LocalDate.of(2026,1,1);
        assertEquals(.05,PaymentTerms.rate(d,d.plusMonths(5).plusDays(14)));
        assertEquals(.06,PaymentTerms.rate(d,d.plusMonths(5).plusDays(15)));
        assertThrows(CustomException.class,()->PaymentTerms.requireBank(new User()));
    }

    @Test void refund() {
        var room = Room.builder().id(9L).status(RoomStatus.TEMPORARILY_HIDDEN).build();
        var req = RentalRequest.builder().room(room).status(RequestStatus.DEPOSIT_CONFIRMED).build();
        when(requests.findLockedById(1L)).thenReturn(Optional.of(req));
        when(rooms.findForMediaUpdate(9L)).thenReturn(Optional.of(room));
        deposits.adminRefundDeposit("admin",1L,"Hủy");
        assertEquals(RoomStatus.DISPLAYING,room.getStatus());
        assertEquals(RequestStatus.REFUNDED,req.getStatus());
        assertThrows(CustomException.class,()->deposits.adminRefundDeposit("admin",1L,"Hủy"));
    }

    @Test void platformOnly() {
        var contract = Contract.builder().landlord(User.builder().id(3L).build()).build();
        var inv = Invoice.builder().contract(contract).paymentRecipient("PLATFORM").status(InvoiceStatus.PENDING_CONFIRM).build();
        when(invoices.findById(1L)).thenReturn(Optional.of(inv));
        assertThrows(CustomException.class,()->landlord.markAsPaid(3L,1L));
        assertEquals(InvoiceStatus.PENDING_CONFIRM,inv.getStatus());
    }

    @Test void webhookAndPayout() {
        var hook = new SepayWebhookController(settlement,deposits);
        ReflectionTestUtils.setField(hook,"key","test");
        var transfer = new SepayWebhookController.Transfer("in","RMHD4",100d,null);
        assertEquals(401,hook.receive("Apikey wrong",transfer).getStatusCode().value());
        var room = Room.builder().id(9L).build();
        var tenant = User.builder().id(5L).build();
        var contract = Contract.builder().id(10L).room(room).tenant(tenant).status(ContractStatus.ACTIVE)
                .depositAmount(50d).startDate(LocalDate.now(PaymentTerms.ZONE)).build();
        var req = RentalRequest.builder().tenant(tenant).room(room).status(RequestStatus.DEPOSIT_CONFIRMED).build();
        var inv = Invoice.builder().id(4L).contract(contract).isFirstInvoice(true).paymentRecipient("PLATFORM")
                .status(InvoiceStatus.UNPAID).viewingRequestId(1L).totalAmount(100d).payoutStatus(PayoutStatus.PENDING).build();
        when(invoices.findLockedById(4L)).thenReturn(Optional.of(inv));
        when(requests.findLockedById(1L)).thenReturn(Optional.of(req));
        when(contracts.findLockedById(10L)).thenReturn(Optional.of(contract));
        settlement.confirm("SEPAY",4L,99d);
        assertEquals(InvoiceStatus.UNPAID,inv.getStatus());
        assertThrows(CustomException.class,()->settlement.disburse("admin",4L));
        hook.receive("Apikey test",transfer);
        hook.receive("Apikey test",transfer);
        assertEquals(InvoiceStatus.PAID,inv.getStatus());
        assertEquals(RequestStatus.DISBURSED,req.getStatus());
        assertEquals(PayoutStatus.WAITING_CHECKIN,inv.getPayoutStatus());
        assertThrows(CustomException.class,()->settlement.disburse("admin",4L));
        settlement.checkIn(5L,4L);
        settlement.disburse("admin",4L);
        assertEquals(PayoutStatus.DISBURSED,inv.getPayoutStatus());
        assertThrows(CustomException.class,()->settlement.disburse("admin",4L));
    }
}
