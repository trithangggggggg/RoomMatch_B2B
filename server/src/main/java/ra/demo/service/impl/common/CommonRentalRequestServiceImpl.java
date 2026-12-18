package ra.demo.service.impl.common;

import ra.demo.service.common.PlatformBankService;

import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.CommonRentalRequestService;
import ra.demo.util.ContactLeakageFilter;
import ra.demo.util.RoomPrivacy;
import ra.demo.util.SecurityUtils;

@Service
public class CommonRentalRequestServiceImpl implements CommonRentalRequestService {

    private final RentalRequestRepository rentalRequestRepository;
    private final UserRepository userRepository;
    private final PlatformBankService platformBankService;

    @org.springframework.beans.factory.annotation.Value("${admin.viewing-deposit:50000}")
    private Double adminViewingDeposit;

    public CommonRentalRequestServiceImpl(
            RentalRequestRepository rentalRequestRepository,
            UserRepository userRepository,
            PlatformBankService platformBankService) {
        this.rentalRequestRepository = rentalRequestRepository;
        this.userRepository = userRepository;
        this.platformBankService = platformBankService;
    }

    @Override
    public RentalRequestResponse getRequestById(String email, Long id) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        RentalRequest request = rentalRequestRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getTenant().getId().equals(user.getId()) &&
            !request.getRoom().getLandlord().getId().equals(user.getId()) &&
            user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không có quyền xem thông tin lịch hẹn này");
        }

        return mapToResponse(request);
    }

    @Override
    public RentalRequestResponse mapToResponse(RentalRequest request) {
        User landlord = request.getRoom().getLandlord();
        User viewer = SecurityUtils.currentUserOrNull();
        boolean admin = viewer != null && viewer.getRole() == UserRole.ADMIN;
        boolean owner = viewer != null && landlord != null && viewer.getId().equals(landlord.getId());
        boolean approved = request.getHoldStage() != null && (request.getStatus() == RequestStatus.ACCEPTED
                || request.getStatus() == RequestStatus.DEPOSIT_SUBMITTED);
        boolean paid = request.getStatus() == RequestStatus.DISBURSED
                || request.getStatus() == RequestStatus.DEPOSIT_CONFIRMED;
        boolean exposeLandlordContact = admin || owner || approved || paid;
        boolean exposeTenantContact = admin || approved || paid || (viewer != null && request.getTenant() != null
                && viewer.getId().equals(request.getTenant().getId()));

        RentalRequestResponse.LandlordInfo landlordInfo = null;
        if (landlord != null) {
            landlordInfo = RentalRequestResponse.LandlordInfo.builder()
                    .id(landlord.getId())
                    .fullName(ContactLeakageFilter.mask(landlord.getFullName()))
                    .phoneNumber(exposeLandlordContact ? landlord.getPhoneNumber() : null)
                    .email(exposeLandlordContact ? landlord.getEmail() : null)
                    .build();
        }

        RentalRequestResponse.RentalRequestResponseBuilder builder = RentalRequestResponse.builder()
                .depositAmount(request.getDepositAmount()).paymentProofUrl(request.getPaymentProofUrl())
                .id(request.getId())
                .room(RentalRequestResponse.RoomInfo.builder()
                        .id(request.getRoom().getId())
                        .roomName(exposeLandlordContact ? request.getRoom().getRoomName()
                                : RoomPrivacy.publicText(request.getRoom().getRoomName(), request.getRoom().getAddress()))
                        .coverImageUrl(request.getRoom().getImages().stream()
                                .sorted(java.util.Comparator.comparing(image -> !Boolean.TRUE.equals(image.getIsCover())))
                                .map(ra.demo.model.entity.RoomImage::getImageUrl)
                                .findFirst().orElse(null))
                        .price(request.getRoom().getPrice())
                        .address(exposeLandlordContact ? request.getRoom().getAddress()
                                : RoomPrivacy.approximateAddress(request.getRoom().getAddress()))
                        .area(request.getRoom().getArea())
                        .floorNumber(request.getRoom().getFloorNumber())
                        .roomNumber(exposeLandlordContact ? request.getRoom().getRoomNumber() : null)
                        .landlord(landlordInfo)
                        .build())
                .message(exposeTenantContact ? request.getMessage() : ContactLeakageFilter.mask(request.getMessage()))
                .preferredViewingTime(exposeTenantContact ? request.getPreferredViewingTime()
                        : ContactLeakageFilter.mask(request.getPreferredViewingTime()))
                .status(request.getStatus())
                .holdStage(request.getHoldStage()).stageDeadline(request.getStageDeadline()).viewingAt(request.getViewingAt())
                .landlordCancelledAt(request.getLandlordCancelledAt())
                .postViewingFeedback(owner && !admin ? null : request.getPostViewingFeedback())
                .rejectReason(exposeLandlordContact ? request.getRejectReason() : ContactLeakageFilter.mask(request.getRejectReason()))
                .createdAt(request.getCreatedAt());

        if (exposeLandlordContact && landlord != null) {
            builder.landlordName(landlord.getFullName())
                   .landlordPhone(landlord.getPhoneNumber())
                   .landlordEmail(landlord.getEmail());
        }

        if (request.getTenant() != null) {
            builder.tenant(RentalRequestResponse.TenantInfo.builder()
                    .id(request.getTenant().getId())
                    .fullName(exposeTenantContact ? request.getTenant().getFullName()
                            : ContactLeakageFilter.mask(request.getTenant().getFullName()))
                    .phoneNumber(exposeTenantContact ? request.getTenant().getPhoneNumber() : null)
                    .email(exposeTenantContact ? request.getTenant().getEmail() : null)
                    .avatar(request.getTenant().getAvatar())
                    .build());
        }

        if (request.getHoldStage() != null && !request.paymentOpen()) return builder.build();
        PlatformBankService.BankInfo bank = platformBankService.getBankInfo();
        builder.adminBankName(bank.bankName())
               .adminBankId(bank.bankId())
               .adminBankAccountNumber(bank.accountNumber())
               .adminBankAccountName(bank.accountName())
               .viewingDeposit(request.getDepositAmount() == null ? adminViewingDeposit : request.getDepositAmount());

        return builder.build();
    }
}
