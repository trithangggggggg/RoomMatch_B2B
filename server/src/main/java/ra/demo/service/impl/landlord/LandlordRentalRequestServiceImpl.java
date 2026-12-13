package ra.demo.service.impl.landlord;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.common.CommonRentalRequestService;
import ra.demo.service.landlord.LandlordRentalRequestService;

@Service
public class LandlordRentalRequestServiceImpl implements LandlordRentalRequestService {

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Override
    @Transactional(readOnly = true)
    public Page<RentalRequestResponse> getLandlordRequests(String email, RequestStatus status, Pageable pageable) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));
        return rentalRequestRepository.findAllByLandlord(landlord, status, pageable)
                .map(commonRentalRequestService::mapToResponse);
    }

    @Override
    @Transactional
    public RentalRequestResponse updateRequestStatus(String email, Long id, String statusStr, String rejectReason) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        RentalRequest request = rentalRequestRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (!request.getRoom().getLandlord().getId().equals(landlord.getId()) && landlord.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu phòng trọ liên quan đến yêu cầu này");
        }

        RequestStatus newStatus;
        try {
            newStatus = RequestStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái yêu cầu không hợp lệ");
        }

        if (newStatus != RequestStatus.ACCEPTED && newStatus != RequestStatus.REJECTED) {
            throw new RuntimeException("Chủ trọ chỉ được phép Chấp nhận (ACCEPTED) hoặc Từ chối (REJECTED) yêu cầu xem phòng");
        }

        if (request.getStatus() != RequestStatus.PENDING) {
            throw new RuntimeException("Yêu cầu này đã được xử lý rồi");
        }

        request.setStatus(newStatus);

        if (newStatus == RequestStatus.ACCEPTED) {
            notificationService.sendNotification(
                    request.getTenant(),
                    "Yêu cầu thuê phòng được chấp nhận",
                    "Chúc mừng! Chủ trọ đã đồng ý yêu cầu thuê phòng của bạn tại: " + request.getRoom().getRoomName(),
                    "/tenant/requests"
            );

        } else if (newStatus == RequestStatus.REJECTED) {
            request.setRejectReason(rejectReason != null ? rejectReason : "Chủ trọ từ chối yêu cầu.");

            notificationService.sendNotification(
                    request.getTenant(),
                    "Yêu cầu thuê phòng bị từ chối",
                    "Yêu cầu thuê phòng của bạn tại: " + request.getRoom().getRoomName() + " đã bị từ chối. Lý do: " + request.getRejectReason(),
                    "/tenant/requests"
            );
        }

        RentalRequest saved = rentalRequestRepository.save(request);
        return commonRentalRequestService.mapToResponse(saved);
    }
}
