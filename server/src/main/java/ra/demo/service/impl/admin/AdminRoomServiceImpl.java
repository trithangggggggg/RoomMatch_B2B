package ra.demo.service.impl.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.UserStatus;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.RefreshTokenService;
import ra.demo.service.admin.AdminRoomService;
import ra.demo.service.common.CommonRoomService;

import java.util.List;

@Service
public class AdminRoomServiceImpl implements AdminRoomService {

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CommonRoomService commonRoomService;

    @Autowired
    private RefreshTokenService refreshTokenService;

    @Override
    @Transactional
    public RoomResponse updateListing(Long id, RoomRequest request) {
        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng trọ"));
        if (room.getStatus() == RoomStatus.RENTED && !room.getPrice().equals(request.getPrice())) {
            throw new IllegalArgumentException("Không thể đổi giá phòng đang cho thuê");
        }
        room.setRoomName(request.getRoomName());
        room.setAddress(request.getAddress());
        room.setArea(request.getArea());
        room.setPrice(request.getPrice());
        room.setDescription(request.getDescription());
        return commonRoomService.mapToRoomResponse(roomRepository.save(room));
    }

    @Override
    @Transactional
    public void deleteRoomAndBanLandlord(String email, Long id) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản admin"));
        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ admin mới có quyền thực hiện chức năng này");
        }

        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phòng trọ"));

        room.setStatus(RoomStatus.INACTIVE);
        roomRepository.save(room);

        User landlord = room.getLandlord();
        if (landlord.getStatus() != UserStatus.LOCKED) {
            landlord.setStatus(UserStatus.LOCKED);
            userRepository.save(landlord);
            refreshTokenService.deleteByUserId(landlord.getId());

            List<Room> landlordRooms = roomRepository.findAllByLandlord(landlord);
            for (Room r : landlordRooms) {
                if (r.getStatus() != RoomStatus.INACTIVE) {
                    r.setStatus(RoomStatus.INACTIVE);
                    roomRepository.save(r);
                }
            }
        }
    }

    @Override
    public Page<RoomResponse> searchAllRoomsForAdmin(String status, Long landlordId, String search, Pageable pageable) {
        RoomStatus roomStatus = null;
        if (status != null && !status.isEmpty() && !status.equalsIgnoreCase("ALL")) {
            roomStatus = RoomStatus.valueOf(status.toUpperCase());
        }

        return roomRepository.searchAllRooms(roomStatus, landlordId, search, pageable)
                .map(commonRoomService::mapToRoomResponse);
    }

    @Override
    @Transactional
    public RoomResponse changeRoomStatus(String email, Long id, String statusStr) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (user.getRole() != UserRole.ADMIN && user.getRole() != UserRole.LANDLORD) {
            throw new RuntimeException("Bạn không có quyền thay đổi trạng thái phòng");
        }

        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        if (user.getRole() == UserRole.LANDLORD && !room.getLandlord().getId().equals(user.getId())) {
            throw new RuntimeException("Bạn không phải chủ phòng trọ này");
        }

        RoomStatus newStatus;
        try {
            newStatus = RoomStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái phòng không hợp lệ");
        }

        if (newStatus == RoomStatus.DISPLAYING && room.getLandlord().getStatus() != UserStatus.ACTIVE)
            throw new ra.demo.exception.CustomException("Tài khoản chủ trọ không hoạt động.", 409);
        room.setStatus(newStatus);
        Room savedRoom = roomRepository.save(room);

        return commonRoomService.mapToRoomResponse(savedRoom);
    }
}
