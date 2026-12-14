package ra.demo.service.impl.common;

import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.CommonRentalRequestService;

@Service
public class CommonRentalRequestServiceImpl implements CommonRentalRequestService {

    private final RentalRequestRepository rentalRequestRepository;
    private final UserRepository userRepository;

    @org.springframework.beans.factory.annotation.Value("${admin.bank-name:Vietcombank}")
    private String adminBankName;

    @org.springframework.beans.factory.annotation.Value("${admin.bank-id:vcb}")
    private String adminBankId;

    @org.springframework.beans.factory.annotation.Value("${admin.bank-account-number:}")
    private String adminBankAccountNumber;

    @org.springframework.beans.factory.annotation.Value("${admin.bank-account-name:}")
    private String adminBankAccountName;

    @org.springframework.beans.factory.annotation.Value("${admin.viewing-deposit:50000}")
    private Double adminViewingDeposit;

    public CommonRentalRequestServiceImpl(RentalRequestRepository rentalRequestRepository, UserRepository userRepository) {
        this.rentalRequestRepository = rentalRequestRepository;
        this.userRepository = userRepository;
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
        boolean exposeLandlordContact = request.getStatus() == RequestStatus.ACCEPTED
                || request.getStatus() == RequestStatus.DEPOSIT_SUBMITTED
                || request.getStatus() == RequestStatus.DEPOSIT_CONFIRMED;

        RentalRequestResponse.LandlordInfo landlordInfo = null;
        if (landlord != null) {
            landlordInfo = RentalRequestResponse.LandlordInfo.builder()
                    .id(landlord.getId())
                    .fullName(landlord.getFullName())
                    .phoneNumber(exposeLandlordContact ? landlord.getPhoneNumber() : null)
                    .email(exposeLandlordContact ? landlord.getEmail() : null)
                    .build();
        }

        RentalRequestResponse.RentalRequestResponseBuilder builder = RentalRequestResponse.builder()
                .depositAmount(request.getDepositAmount()).paymentProofUrl(request.getPaymentProofUrl())
                .id(request.getId())
                .room(RentalRequestResponse.RoomInfo.builder()
                        .id(request.getRoom().getId())
                        .roomName(request.getRoom().getRoomName())
                        .coverImageUrl(request.getRoom().getImages().stream()
                                .sorted(java.util.Comparator.comparing(image -> !Boolean.TRUE.equals(image.getIsCover())))
                                .map(ra.demo.model.entity.RoomImage::getImageUrl)
                                .findFirst().orElse(null))
                        .price(request.getRoom().getPrice())
                        .address(request.getRoom().getAddress())
                        .area(request.getRoom().getArea())
                        .floorNumber(request.getRoom().getFloorNumber())
                        .roomNumber(request.getRoom().getRoomNumber())
                        .landlord(landlordInfo)
                        .build())
                .message(request.getMessage())
                .preferredViewingTime(request.getPreferredViewingTime())
                .status(request.getStatus())
                .rejectReason(request.getRejectReason())
                .createdAt(request.getCreatedAt());

        if (exposeLandlordContact && landlord != null) {
            builder.landlordName(landlord.getFullName())
                   .landlordPhone(landlord.getPhoneNumber())
                   .landlordEmail(landlord.getEmail());
        }

        if (request.getTenant() != null) {
            builder.tenant(RentalRequestResponse.TenantInfo.builder()
                    .id(request.getTenant().getId())
                    .fullName(request.getTenant().getFullName())
                    .phoneNumber(request.getTenant().getPhoneNumber())
                    .email(request.getTenant().getEmail())
                    .avatar(request.getTenant().getAvatar())
                    .build());
        }

        builder.adminBankName(adminBankName)
               .adminBankId(adminBankId)
               .adminBankAccountNumber(adminBankAccountNumber)
               .adminBankAccountName(adminBankAccountName)
               .viewingDeposit(request.getDepositAmount() == null ? adminViewingDeposit : request.getDepositAmount());

        return builder.build();
    }
}
