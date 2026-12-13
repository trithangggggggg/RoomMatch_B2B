package ra.demo.service.impl.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.admin.AdminRentalRequestService;
import ra.demo.service.common.CommonRentalRequestService;

import java.util.List;

@Service
public class AdminRentalRequestServiceImpl implements AdminRentalRequestService {

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Override
    @Transactional(readOnly = true)
    public Page<RentalRequestResponse> getAdminRequests(String email, String search, RequestStatus status, Pageable pageable) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền truy cập");
        }

        return rentalRequestRepository.searchAllRequestsForAdmin(search, status, pageable)
                .map(commonRentalRequestService::mapToResponse);
    }

    @Override
    @Transactional
    public RentalRequestResponse adminConfirmDeposit(String email, Long id) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền thực hiện hành động này");
        }

        RentalRequest request = rentalRequestRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy yêu cầu thuê phòng"));

        if (request.getStatus() != RequestStatus.DEPOSIT_SUBMITTED) {
            throw new RuntimeException("Yêu cầu này chưa được khai báo đặt cọc");
        }

        Room room = request.getRoom();
        if (room.getStatus() != RoomStatus.DISPLAYING) {
            throw new RuntimeException("Không thể duyệt cọc vì phòng hiện không còn ở trạng thái Đang hiển thị.");
        }

        request.setStatus(RequestStatus.DEPOSIT_CONFIRMED);
        RentalRequest saved = rentalRequestRepository.save(request);

        room.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
        roomRepository.save(room);

        notificationService.sendNotification(
                request.getTenant(),
                "Duyệt cọc giữ phòng thành công",
                "Cọc giữ phòng của bạn tại " + request.getRoom().getRoomName() + " đã được xác nhận. Phòng đã được giữ cho bạn.",
                "/tenant/requests"
        );

        List<RentalRequest> otherRequests = rentalRequestRepository.findAllByRoom(room);
        for (RentalRequest otherReq : otherRequests) {
            if (!otherReq.getId().equals(request.getId()) && 
                (otherReq.getStatus() == RequestStatus.PENDING || 
                 otherReq.getStatus() == RequestStatus.ACCEPTED ||
                 otherReq.getStatus() == RequestStatus.DEPOSIT_SUBMITTED)) {
                
                otherReq.setStatus(RequestStatus.REJECTED);
                otherReq.setRejectReason("Phòng đã được đặt cọc bởi khách thuê khác.");
                rentalRequestRepository.save(otherReq);
                
                notificationService.sendNotification(
                        otherReq.getTenant(),
                        "Yêu cầu thuê phòng bị hủy",
                        "Phòng " + room.getRoomName() + " đã được đặt cọc bởi người khác. Yêu cầu của bạn đã bị hủy.",
                        "/tenant/requests"
                );
            }
        }

        notificationService.sendNotification(
                request.getRoom().getLandlord(),
                "Khách thuê đặt cọc giữ phòng",
                "Khách thuê " + request.getTenant().getFullName() + " đã đặt cọc giữ phòng " + request.getRoom().getRoomName() + ".",
                "/landlord/requests"
        );

        return commonRentalRequestService.mapToResponse(saved);
    }
}
