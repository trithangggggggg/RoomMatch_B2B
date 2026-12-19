package ra.demo.service.impl.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.common.ContractMapper;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.admin.SettlementService;
import ra.demo.service.common.PaymentTerms;
import ra.demo.service.landlord.LandlordContractService;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class LandlordContractServiceImpl implements LandlordContractService {

    private final ContractRepository contractRepository;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;
    private final RentalRequestRepository rentalRequestRepository;
    private final NotificationService notificationService;
    private final SettlementService settlement;
    private final ra.demo.service.common.IdentityService identities;
    private final ra.demo.service.common.CashbackService cashback;

    @Override
    @Transactional
    public ContractResponse createContract(Long landlordId, ContractRequest request) {
        Room room = roomRepository.findForMediaUpdate(request.getRoomId())
                .orElseThrow(() -> new CustomException("Không tìm thấy phòng trọ", 404));

        if (!room.getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền tạo hợp đồng cho phòng này", 403);
        }

        if (room.isSampleListing()) {
            throw new CustomException("Không thể tạo hợp đồng cho phòng mẫu.", 409);
        }
        PaymentTerms.requireBank(room.getLandlord());
        if (room.getLandlord().getEkycStatus() != ra.demo.model.enums.EkycStatus.VERIFIED) {
            throw new CustomException("Tài khoản của bạn (Chủ trọ) chưa được xác minh danh tính (eKYC). Vui lòng xác minh danh tính trước khi tạo hợp đồng.", 400);
        }

        if (room.getStatus() != RoomStatus.DISPLAYING && room.getStatus() != RoomStatus.TEMPORARILY_HIDDEN) {
            throw new CustomException("Phòng này không ở trạng thái trống để cho thuê", 400);
        }

        if (!contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE).isEmpty()
                || !contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.PENDING_CONFIRM).isEmpty()) {
            throw new CustomException("Phòng này hiện đã có hợp đồng đang hiệu lực hoặc đang chờ khách xác nhận", 400);
        }

        if (request.getStartDate() == null || request.getEndDate() == null || !request.getEndDate().isAfter(request.getStartDate())) {
            throw new CustomException("Ngày kết thúc hợp đồng phải sau ngày bắt đầu", 400);
        }

        if (request.getMonthlyRent() == null || !Double.isFinite(request.getMonthlyRent()) || request.getMonthlyRent() <= 0) {
            throw new CustomException("Giá thuê hàng tháng phải lớn hơn 0", 400);
        }

        if (request.getDepositAmount() == null || !Double.isFinite(request.getDepositAmount()) || request.getDepositAmount() < 0) {
            throw new CustomException("Tiền đặt cọc không được là số âm", 400);
        }

        // Check if tenant exists
        String tenantStr = request.getTenantEmailOrPhone().trim();
        User tenant = userRepository.findByEmail(tenantStr)
                .orElseGet(() -> userRepository.findByPhoneNumber(tenantStr)
                        .orElseThrow(() -> new CustomException("Không tìm thấy khách thuê với Email hoặc SĐT này. Khách thuê cần đăng ký tài khoản trước.", 404)));

        if (tenant.getRole() != UserRole.TENANT) {
            throw new CustomException("Tài khoản này không phải là khách thuê", 400);
        }

        if (tenant.getFullName() == null || tenant.getPhoneNumber() == null) {
            throw new CustomException("Thông tin cá nhân của khách thuê chưa đầy đủ và hợp lệ", 400);
        }

        if (tenant.getEkycStatus() != ra.demo.model.enums.EkycStatus.VERIFIED) {
            throw new CustomException("Tài khoản của khách thuê chưa được xác minh danh tính (eKYC). Vui lòng yêu cầu khách thuê xác minh trước khi ký hợp đồng.", 400);
        }

        if (tenant.getIdCardNumber() == null || tenant.getIdCardNumber().isBlank()) {
            throw new CustomException("Vui lòng đề nghị khách thuê bổ sung số CMND/CCCD trong hồ sơ trước khi lập hợp đồng.");
        }

        for (var booking : rentalRequestRepository.findAllByRoom(room)) {
            if (booking.getStatus() == RequestStatus.DEPOSIT_CONFIRMED) {
                if (!booking.getTenant().getId().equals(tenant.getId()) || booking.getLandlordCancelledAt() != null
                        || booking.getHoldStage() == ra.demo.model.enums.HoldStage.REVIEW)
                    throw new CustomException("Phòng đang giữ cọc hoặc chờ đối soát.", 409);
            } else if (booking.paymentOpen() || booking.getStatus() == RequestStatus.DEPOSIT_SUBMITTED
                    || (booking.getHoldStage() != null && booking.getTenant().getId().equals(tenant.getId())
                    && (booking.getStatus() == RequestStatus.PENDING || booking.getStatus() == RequestStatus.ACCEPTED))) {
                throw new CustomException("Hãy hoàn tất bước giữ phòng trước khi lập hợp đồng.", 409);
            }
        }

        identities.requireRecipient(room.getLandlord());
        Contract contract = Contract.builder()
                .room(room)
                .landlord(room.getLandlord())
                .tenant(tenant)
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .depositAmount(request.getDepositAmount())
                .monthlyRent(request.getMonthlyRent())
                .status(ContractStatus.PENDING_CONFIRM)
                .notes(request.getNotes())
                .landlordDob(request.getLandlordDob())
                .landlordHktt(request.getLandlordHktt())
                .landlordCmnd(request.getLandlordCmnd())
                .landlordCmndDate(request.getLandlordCmndDate())
                .landlordCmndPlace(request.getLandlordCmndPlace())
                .tenantDob(request.getTenantDob())
                .tenantHktt(request.getTenantHktt())
                .tenantCmnd(tenant.getIdCardNumber())
                .tenantCmndDate(tenant.getIdCardDate())
                .tenantCmndPlace(tenant.getIdCardPlace())
                .floorNumber(request.getFloorNumber())
                .roomNumber(request.getRoomNumber())
                .paymentMethod(request.getPaymentMethod())
                .electricityPrice(request.getElectricityPrice())
                .waterPrice(request.getWaterPrice())
                .build();

        ra.demo.service.common.ContractDocument.prepare(contract, request);
        cashback.prepareDraft(contract, request.isCommercialFeesEnabled());
        contract = contractRepository.save(contract);

        // Giữ phòng tạm ẩn trong lúc chờ khách thuê xem & ký xác nhận hợp đồng
        if (room.getStatus() == RoomStatus.DISPLAYING) {
            room.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
            roomRepository.save(room);
        }

        notificationService.sendNotification(
                tenant,
                "Yêu cầu ký xác nhận hợp đồng thuê phòng",
                "Chủ trọ " + room.getLandlord().getFullName() + " đã gửi dự thảo hợp đồng phòng " + room.getRoomName() + ". Vui lòng kiểm tra điều khoản và bấm Xác nhận ký.",
                "/tenant/contracts"
        );

        return ContractMapper.forLandlord(contract);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ContractResponse> getLandlordContracts(Long landlordId, Pageable pageable) {
        return contractRepository.findByLandlordId(landlordId, pageable).map(ContractMapper::forLandlord);
    }

    @Override
    @Transactional
    public void terminateContract(Long landlordId, Long contractId) {
        Contract contract = settlement.prepareTermination(landlordId, contractId);
        boolean early = contract.getStartDate().isAfter(LocalDate.now(PaymentTerms.ZONE));
        contract.setStatus(ContractStatus.TERMINATED);
        contractRepository.save(contract);

        Room room = roomRepository.findForMediaUpdate(contract.getRoom().getId()).orElseThrow();
        boolean hasOtherActiveContract = contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE)
                .stream().anyMatch(c -> !c.getId().equals(contract.getId()));
        if (room.getStatus() == RoomStatus.RENTED && !hasOtherActiveContract) {
            room.setStatus(early || !rentalRequestRepository.findAllByRoomAndStatus(room,
                    RequestStatus.DEPOSIT_CONFIRMED).isEmpty()
                    ? RoomStatus.TEMPORARILY_HIDDEN : RoomStatus.DISPLAYING);
            roomRepository.save(room);
        }

        notificationService.sendNotification(
                contract.getTenant(),
                "Hợp đồng thuê phòng đã được thanh lý",
                early ? "Chủ trọ đã hủy trước ngày nhận phòng. Vui lòng theo dõi khoản hoàn tại mục hóa đơn và lịch xem phòng."
                        : "Chủ trọ đã thanh lý hợp đồng phòng " + room.getRoomName() + ". Bạn hiện có thể gửi đánh giá cho phòng trọ này.",
                "/tenant/contracts"
        );
    }

    @Override
    @Transactional
    public void deleteContract(Long landlordId, Long contractId) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        if (!contract.getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hợp đồng này", 403);
        }

        if (contract.getStatus() == ContractStatus.ACTIVE) {
            throw new CustomException("Không thể xóa hợp đồng đang hiệu lực. Vui lòng hủy hợp đồng trước.", 400);
        }

        if ((contract.getInvoices() != null && !contract.getInvoices().isEmpty()) || contract.getReview() != null) {
            throw new CustomException("Không thể xóa hợp đồng đã phát sinh hóa đơn hoặc đánh giá nhằm bảo toàn lịch sử giao dịch.", 400);
        }

        contractRepository.delete(contract);
    }
}
