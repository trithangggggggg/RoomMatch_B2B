package ra.demo.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.dto.request.InvoiceRequest;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.CommonRentalRequestService;
import ra.demo.service.common.CommonRoomService;
import ra.demo.service.common.NotificationService;
import ra.demo.service.impl.landlord.LandlordContractServiceImpl;
import ra.demo.service.impl.landlord.LandlordInvoiceServiceImpl;
import ra.demo.service.impl.landlord.LandlordRentalRequestServiceImpl;
import ra.demo.service.impl.landlord.LandlordRoomServiceImpl;
import ra.demo.service.impl.tenant.TenantRentalRequestServiceImpl;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BusinessFlowLogicTest {

    @Mock private RoomRepository roomRepository;
    @Mock private UserRepository userRepository;
    @Mock private ContractRepository contractRepository;
    @Mock private RentalRequestRepository rentalRequestRepository;
    @org.mockito.Spy private ra.demo.service.common.InvoiceMapper mapper = new ra.demo.service.common.InvoiceMapper();
    @Mock private InvoiceRepository invoiceRepository;
    @Mock private NotificationService notificationService;
    @Mock private CommonRoomService commonRoomService;
    @Mock private ra.demo.service.common.IdentityService identities;
    @Mock private CommonRentalRequestService commonRentalRequestService;

    @InjectMocks private LandlordRoomServiceImpl landlordRoomService;
    @InjectMocks private LandlordRentalRequestServiceImpl landlordRentalRequestService;
    @InjectMocks private TenantRentalRequestServiceImpl tenantRentalRequestService;
    @InjectMocks private LandlordContractServiceImpl landlordContractService;
    @InjectMocks private LandlordInvoiceServiceImpl landlordInvoiceService;

    @Test
    void landlordCannotManuallyChangeRentedRoomStatus() {
        User landlord = User.builder().id(10L).email("ll@test.vn").role(UserRole.LANDLORD).build();
        Room rentedRoom = Room.builder().id(1L).landlord(landlord).status(RoomStatus.RENTED).build();

        when(roomRepository.findForMediaUpdate(1L)).thenReturn(Optional.of(rentedRoom));
        when(userRepository.findByEmail("ll@test.vn")).thenReturn(Optional.of(landlord));

        RuntimeException ex = assertThrows(RuntimeException.class,
                () -> landlordRoomService.changeRoomStatus("ll@test.vn", 1L, "DISPLAYING"));
        assertTrue(ex.getMessage().contains("hợp đồng thuê"));
    }

    @Test
    void landlordCannotForgeDepositConfirmedOnRentalRequest() {
        User landlord = User.builder().id(10L).email("ll@test.vn").role(UserRole.LANDLORD).build();
        Room room = Room.builder().id(1L).landlord(landlord).status(RoomStatus.DISPLAYING).build();
        RentalRequest req = RentalRequest.builder().id(5L).room(room).status(RequestStatus.PENDING).build();

        when(userRepository.findByEmail("ll@test.vn")).thenReturn(Optional.of(landlord));
        when(rentalRequestRepository.findLockedById(5L)).thenReturn(Optional.of(req));

        assertThrows(RuntimeException.class,
                () -> landlordRentalRequestService.updateRequestStatus("ll@test.vn", 5L, "DEPOSIT_CONFIRMED", null));
    }

    @Test
    void cannotDeleteDepositConfirmedRentalRequest() {
        User tenant = User.builder().id(20L).email("tn@test.vn").role(UserRole.TENANT).build();
        User landlord = User.builder().id(10L).email("ll@test.vn").role(UserRole.LANDLORD).build();
        Room room = Room.builder().id(1L).landlord(landlord).build();
        RentalRequest req = RentalRequest.builder().id(6L).tenant(tenant).room(room).status(RequestStatus.DEPOSIT_CONFIRMED).build();

        when(userRepository.findByEmail("tn@test.vn")).thenReturn(Optional.of(tenant));
        when(rentalRequestRepository.findLockedById(6L)).thenReturn(Optional.of(req));

        assertThrows(RuntimeException.class,
                () -> tenantRentalRequestService.deleteRequest("tn@test.vn", 6L));
        verify(rentalRequestRepository, never()).delete(any());
    }

    @Test
    void createContract_shouldRejectInvalidDateRange() {
        User landlord = User.builder().bankName("vcb").bankAccountNumber("123").bankAccountName("Test").id(10L).role(UserRole.LANDLORD).ekycStatus(EkycStatus.VERIFIED).build();
        Room room = Room.builder().id(1L).landlord(landlord).status(RoomStatus.DISPLAYING).build();

        ContractRequest req = new ContractRequest();
        req.setRoomId(1L);
        req.setStartDate(LocalDate.of(2026, 12, 15));
        req.setEndDate(LocalDate.of(2026, 12, 10));
        req.setMonthlyRent(3000000.0);
        req.setDepositAmount(3000000.0);

        when(roomRepository.findForMediaUpdate(1L)).thenReturn(Optional.of(room));
        when(contractRepository.findByRoomIdAndStatus(1L, ContractStatus.ACTIVE)).thenReturn(Collections.emptyList());

        assertThrows(CustomException.class, () -> landlordContractService.createContract(10L, req));
    }

    @Test
    void deleteContract_shouldBlockDeletingContractWithInvoices() {
        User landlord = User.builder().id(10L).build();
        Contract contract = Contract.builder()
                .id(100L)
                .landlord(landlord)
                .status(ContractStatus.TERMINATED)
                .invoices(List.of(Invoice.builder().id(1L).build()))
                .build();

        when(contractRepository.findById(100L)).thenReturn(Optional.of(contract));

        assertThrows(CustomException.class, () -> landlordContractService.deleteContract(10L, 100L));
        verify(contractRepository, never()).delete(any());
    }

    @Test
    void updateInvoice_shouldBlockEditingPendingConfirmInvoice() {
        User landlord = User.builder().id(10L).build();
        Contract contract = Contract.builder().id(100L).landlord(landlord).build();
        Invoice invoice = Invoice.builder().id(50L).contract(contract).status(InvoiceStatus.PENDING_CONFIRM).build();

        when(invoiceRepository.findById(50L)).thenReturn(Optional.of(invoice));

        InvoiceRequest req = new InvoiceRequest();
        req.setMonth(12);
        req.setYear(2026);

        assertThrows(CustomException.class, () -> landlordInvoiceService.updateInvoice(10L, 50L, req));
    }

    @Test
    void generateInvoice_shouldUseContractUtilityPriceSnapshotInsteadOfRoomPrice() {
        User landlord = User.builder().bankName("vcb").bankAccountNumber("123").bankAccountName("Test").id(10L).fullName("Chủ trọ A").build();
        User tenant = User.builder().id(20L).fullName("Khách B").build();
        Room room = Room.builder().id(1L).roomName("P101").landlord(landlord)
                .electricityPrice(5000.0) // Landlord hiked room price mid-contract
                .waterPrice(40000.0)
                .internetPrice(100000.0)
                .cleaningFee(50000.0)
                .build();
        Contract contract = Contract.builder()
                .id(100L).room(room).landlord(landlord).tenant(tenant)
                .status(ContractStatus.ACTIVE)
                .startDate(LocalDate.of(2026, 1, 1))
                .monthlyRent(3000000.0)
                .electricityPrice(3500.0) // Contract snapshot price
                .waterPrice(25000.0)
                .roommates(Collections.emptyList())
                .build();

        InvoiceRequest req = new InvoiceRequest();
        req.setContractId(100L);
        req.setMonth(12);
        req.setYear(2026);
        req.setElectricityIndex(100.0); // 100 * 3500 = 350,000 (NOT 500,000)
        req.setWaterIndex(2.0);         // 2 * 25000 = 50,000 (NOT 80,000)

        when(contractRepository.findById(100L)).thenReturn(Optional.of(contract));
        when(invoiceRepository.existsByContractIdAndMonthAndYear(100L, 12, 2026)).thenReturn(false);
        when(invoiceRepository.save(any(Invoice.class))).thenAnswer(inv -> {
            Invoice saved = inv.getArgument(0);
            saved.setId(999L);
            return saved;
        });

        var res = landlordInvoiceService.generateInvoice(10L, req);

        assertEquals(350000.0, res.getElectricityFee());
        assertEquals(50000.0, res.getWaterFee());
        assertEquals(3000000.0 + 350000.0 + 50000.0 + 100000.0 + 50000.0, res.getTotalAmount());
    }
}
