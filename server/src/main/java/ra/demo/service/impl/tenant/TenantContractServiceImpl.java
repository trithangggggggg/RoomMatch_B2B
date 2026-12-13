package ra.demo.service.impl.tenant;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Invoice;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.Room;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.tenant.TenantContractService;

import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class TenantContractServiceImpl implements TenantContractService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ContractRepository contractRepository;
    private final RoomRepository roomRepository;
    private final InvoiceRepository invoiceRepository;
    private final RentalRequestRepository rentalRequestRepository;
    private final NotificationService notificationService;

    @Value("${admin.viewing-deposit:500000}")
    private Double adminViewingDeposit;

    @Override
    @Transactional(readOnly = true)
    public Page<ContractResponse> getTenantContracts(Long tenantId, Pageable pageable) {
        return contractRepository.findByTenantId(tenantId, pageable).map(this::mapToResponse);
    }

    @Override
    @Transactional
    public ContractResponse confirmContract(Long tenantId, Long contractId) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        if (!contract.getTenant().getId().equals(tenantId)) {
            throw new CustomException("Bạn không có quyền xác nhận hợp đồng này", 403);
        }

        if (contract.getStatus() != ContractStatus.PENDING_CONFIRM) {
            throw new CustomException("Hợp đồng này không ở trạng thái chờ xác nhận", 400);
        }

        Room room = contract.getRoom();
        if (!contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE).isEmpty()) {
            throw new CustomException("Phòng này hiện đã có hợp đồng khác đang hiệu lực", 400);
        }

        contract.setStatus(ContractStatus.ACTIVE);
        contract = contractRepository.save(contract);

        room.setStatus(RoomStatus.RENTED);
        roomRepository.save(room);

        LocalDate startDate = contract.getStartDate();
        Double rawDeposit = contract.getDepositAmount() != null ? contract.getDepositAmount() : 0.0;
        Double roomFee = contract.getMonthlyRent() != null ? contract.getMonthlyRent() : 0.0;

        List<RentalRequest> roomRequests = rentalRequestRepository.findAllByRoom(room);
        boolean hasConfirmedViewingDeposit = roomRequests.stream().anyMatch(req ->
                req.getTenant().getId().equals(tenantId) && req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED);
        Double viewingDepositCredit = (hasConfirmedViewingDeposit && adminViewingDeposit != null && adminViewingDeposit > 0)
                ? adminViewingDeposit : 0.0;
        Double depositFee = Math.max(0.0, rawDeposit - viewingDepositCredit);
        Double totalAmount = depositFee + roomFee;

        Invoice invoice = Invoice.builder()
                .contract(contract)
                .month(startDate.getMonthValue())
                .year(startDate.getYear())
                .electricityIndex(0.0)
                .waterIndex(0.0)
                .electricityFee(0.0)
                .waterFee(0.0)
                .internetFee(0.0)
                .serviceFee(0.0)
                .depositFee(depositFee)
                .roomFee(roomFee)
                .totalAmount(totalAmount)
                .status(InvoiceStatus.UNPAID)
                .dueDate(LocalDate.now(VN_ZONE).plusDays(3))
                .billingStartDate(startDate)
                .billingEndDate(startDate.plusMonths(1).minusDays(1))
                .build();
        invoiceRepository.save(invoice);

        // Từ chối các yêu cầu còn mở của khách thuê khác cho phòng này
        for (RentalRequest req : roomRequests) {
            boolean isOpen = req.getStatus() == RequestStatus.PENDING
                    || req.getStatus() == RequestStatus.ACCEPTED
                    || req.getStatus() == RequestStatus.DEPOSIT_SUBMITTED;
            if (isOpen && !req.getTenant().getId().equals(tenantId)) {
                req.setStatus(RequestStatus.REJECTED);
                req.setRejectReason("Phòng trọ này đã được cho thuê");
                rentalRequestRepository.save(req);
                notificationService.sendNotification(
                        req.getTenant(),
                        "Yêu cầu thuê phòng đã kết thúc",
                        "Phòng " + room.getRoomName() + " đã được ký hợp đồng thuê.",
                        "/tenant/requests"
                );
            }
        }

        NumberFormat currencyFormat = NumberFormat.getCurrencyInstance(new Locale("vi", "VN"));
        String formattedAmount = currencyFormat.format(totalAmount);

        notificationService.sendNotification(
                contract.getLandlord(),
                "Khách thuê đã ký xác nhận hợp đồng",
                "Khách thuê " + contract.getTenant().getFullName() + " đã xác nhận ký hợp đồng phòng " + room.getRoomName() + ". Hợp đồng đã có hiệu lực và hóa đơn kỳ đầu (" + formattedAmount + ") đã được tạo.",
                "/landlord/contracts"
        );
        notificationService.sendNotification(
                contract.getTenant(),
                "Hợp đồng có hiệu lực & Hóa đơn kỳ đầu",
                "Bạn đã ký xác nhận hợp đồng phòng " + room.getRoomName() + ". Hóa đơn kỳ đầu là " + formattedAmount + ". Vui lòng thanh toán đúng hạn.",
                "/tenant/invoices"
        );

        return mapToResponse(contract);
    }

    @Override
    @Transactional
    public ContractResponse rejectContract(Long tenantId, Long contractId, String reason) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        if (!contract.getTenant().getId().equals(tenantId)) {
            throw new CustomException("Bạn không có quyền từ chối hợp đồng này", 403);
        }

        if (contract.getStatus() != ContractStatus.PENDING_CONFIRM) {
            throw new CustomException("Chỉ có thể từ chối hợp đồng đang chờ xác nhận", 400);
        }

        String rejectNote = (reason != null && !reason.isBlank()) ? reason.trim() : "Khách thuê từ chối ký hợp đồng";
        contract.setStatus(ContractStatus.TERMINATED);
        contract.setNotes((contract.getNotes() != null && !contract.getNotes().isBlank() ? contract.getNotes() + "\n" : "")
                + "[Khách thuê từ chối]: " + rejectNote);
        contract = contractRepository.save(contract);

        Room room = contract.getRoom();
        boolean hasConfirmedDeposit = rentalRequestRepository.findAllByRoom(room).stream()
                .anyMatch(r -> r.getStatus() == RequestStatus.DEPOSIT_CONFIRMED);
        if (room.getStatus() == RoomStatus.TEMPORARILY_HIDDEN && !hasConfirmedDeposit) {
            room.setStatus(RoomStatus.DISPLAYING);
            roomRepository.save(room);
        }

        notificationService.sendNotification(
                contract.getLandlord(),
                "Khách thuê từ chối dự thảo hợp đồng",
                "Khách thuê " + contract.getTenant().getFullName() + " đã từ chối dự thảo hợp đồng phòng " + room.getRoomName() + ". Lý do: " + rejectNote,
                "/landlord/contracts"
        );

        return mapToResponse(contract);
    }

    private ContractResponse mapToResponse(Contract contract) {
        boolean reviewed = contract.getReview() != null;
        int headcount = 1 + (contract.getRoommates() != null ? contract.getRoommates().size() : 0);

        return ContractResponse.builder()
                .id(contract.getId())
                .roomId(contract.getRoom().getId())
                .roomName(contract.getRoom().getRoomName())
                .roomAddress(contract.getRoom().getAddress())
                .landlordId(contract.getLandlord().getId())
                .landlordName(contract.getLandlord().getFullName())
                .landlordPhone(contract.getLandlord().getPhoneNumber())
                .tenantId(contract.getTenant().getId())
                .tenantName(contract.getTenant().getFullName())
                .tenantPhone(contract.getTenant().getPhoneNumber())
                .tenantEmail(contract.getTenant().getEmail())
                .startDate(contract.getStartDate())
                .endDate(contract.getEndDate())
                .depositAmount(contract.getDepositAmount())
                .monthlyRent(contract.getMonthlyRent())
                .status(contract.getStatus())
                .notes(contract.getNotes())
                .landlordDob(contract.getLandlordDob())
                .landlordHktt(contract.getLandlordHktt())
                .landlordCmnd(contract.getLandlordCmnd())
                .landlordCmndDate(contract.getLandlordCmndDate())
                .landlordCmndPlace(contract.getLandlordCmndPlace())
                .tenantDob(contract.getTenantDob())
                .tenantHktt(contract.getTenantHktt())
                .tenantCmnd(contract.getTenantCmnd())
                .tenantCmndDate(contract.getTenantCmndDate())
                .tenantCmndPlace(contract.getTenantCmndPlace())
                .floorNumber(contract.getFloorNumber())
                .roomNumber(contract.getRoomNumber())
                .paymentMethod(contract.getPaymentMethod())
                .electricityPrice(contract.getElectricityPrice())
                .waterPrice(contract.getWaterPrice())
                .internetPrice(contract.getRoom().getInternetPrice())
                .cleaningFee(contract.getRoom().getCleaningFee())
                .headcount(headcount)
                .reviewed(reviewed)
                .createdAt(contract.getCreatedAt())
                .build();
    }
}
