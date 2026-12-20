package ra.demo.service.impl.landlord;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Amenity;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.RoomImage;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.AmenityRepository;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.RoomImageRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.CommonRoomService;
import ra.demo.service.landlord.LandlordRoomService;
import ra.demo.util.ContactLeakageFilter;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class LandlordRoomServiceImpl implements LandlordRoomService {

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AmenityRepository amenityRepository;

    @Autowired
    private RoomImageRepository roomImageRepository;

    @Autowired
    private ContractRepository contractRepository;

    @Autowired
    private ra.demo.service.common.LeakageAlertService leakageAlerts;

    @Autowired private ra.demo.service.common.IdentityService identities;

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private ra.demo.service.common.UploadService uploadService;

    @Autowired
    private CommonRoomService commonRoomService;

    @Override
    @Transactional
    public RoomResponse createRoom(String email, RoomRequest request) {
        User user = userRepository.findLockedByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (user.getRole() != UserRole.LANDLORD && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ chủ trọ mới có quyền đăng tin phòng trọ");
        }

        if (user.getRole() == UserRole.LANDLORD && user.getEkycStatus() != EkycStatus.VERIFIED) {
            throw new RuntimeException("Tài khoản của bạn chưa được xác minh danh tính (eKYC). Vui lòng xác minh để đăng tin.");
        }

        identities.requireRecipient(user);
        if (user.getRole() == UserRole.LANDLORD && user.getReputationScore() < 40)
            throw new ra.demo.exception.CustomException("Điểm uy tín dưới 40. Tạm dừng đăng tin mới để Admin rà soát.", 403);
        ContactLeakageFilter.validateListing(request.getRoomName(), request.getDescription(), request.getAddress());
        Room room = Room.builder()
                .landlord(user)
                .roomName(request.getRoomName())
                .address(request.getAddress())
                .area(request.getArea())
                .price(request.getPrice())
                .description(request.getDescription())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .roomType(request.getRoomType() != null ? ra.demo.model.enums.RoomType.valueOf(request.getRoomType()) : null)
                .maxCapacity(request.getMaxCapacity() == null ? null : request.getMaxCapacity().intValueExact())
                .floorNumber(request.getFloorNumber() == null ? null : request.getFloorNumber().intValueExact())
                .roomNumber(request.getRoomNumber())
                .depositAmount(request.getDepositAmount())
                .electricityPrice(request.getElectricityPrice())
                .waterPrice(request.getWaterPrice())
                .internetPrice(request.getInternetPrice())
                .cleaningFee(request.getCleaningFee())
                .parkingFee(request.getParkingFee())
                .status(RoomStatus.DRAFT)
                .build();

        if (request.getAmenityIds() != null && !request.getAmenityIds().isEmpty()) {
            Set<Amenity> amenities = new HashSet<>(amenityRepository.findAllById(request.getAmenityIds()));
            room.setAmenities(amenities);
        }

        Room savedRoom = roomRepository.save(room);
        return commonRoomService.mapToRoomResponse(savedRoom);
    }

    @Override
    @Transactional
    public RoomResponse updateRoom(String email, Long id, RoomRequest request) {
        Room room = roomRepository.findForMediaUpdate(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (!room.getLandlord().getId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu tin đăng phòng trọ này");
        }

        if (room.getStatus() == RoomStatus.RENTED && !room.getPrice().equals(request.getPrice())) {
            throw new RuntimeException("Không được thay đổi giá thuê của phòng đang có hợp đồng thuê hiệu lực.");
        }

        ContactLeakageFilter.validateListing(request.getRoomName(), request.getDescription(), request.getAddress());
        room.setRoomName(request.getRoomName());
        room.setAddress(request.getAddress());
        room.setArea(request.getArea());
        room.setPrice(request.getPrice());
        room.setDescription(request.getDescription());
        room.setLatitude(request.getLatitude() != null ? request.getLatitude() : room.getLatitude());
        room.setLongitude(request.getLongitude() != null ? request.getLongitude() : room.getLongitude());
        room.setRoomType(request.getRoomType() != null ? ra.demo.model.enums.RoomType.valueOf(request.getRoomType()) : null);
        room.setMaxCapacity(request.getMaxCapacity() == null ? null : request.getMaxCapacity().intValueExact());
        room.setFloorNumber(request.getFloorNumber() == null ? null : request.getFloorNumber().intValueExact());
        room.setRoomNumber(request.getRoomNumber());
        room.setDepositAmount(request.getDepositAmount());
        room.setElectricityPrice(request.getElectricityPrice());
        room.setWaterPrice(request.getWaterPrice());
        room.setInternetPrice(request.getInternetPrice());
        room.setCleaningFee(request.getCleaningFee());
        room.setParkingFee(request.getParkingFee());

        if (request.getAmenityIds() != null) {
            Set<Amenity> amenities = new HashSet<>(amenityRepository.findAllById(request.getAmenityIds()));
            room.setAmenities(amenities);
        } else {
            room.getAmenities().clear();
        }

        Room updatedRoom = roomRepository.save(room);
        return commonRoomService.mapToRoomResponse(updatedRoom);
    }

    @Override
    @Transactional
    public void deleteRoom(String email, Long id) {
        Room room = roomRepository.findForMediaUpdate(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (!room.getLandlord().getId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu tin đăng phòng trọ này");
        }

        if (Boolean.TRUE.equals(room.getHiddenByAdmin())) {
            throw new RuntimeException("Không thể xóa tin đang bị quản trị viên ẩn.");
        }
        if (room.getStatus() != RoomStatus.DRAFT && room.getStatus() != RoomStatus.TEMPORARILY_HIDDEN) {
            throw new RuntimeException("Chỉ có thể xóa phòng ở trạng thái Bản nháp hoặc Tạm ẩn");
        }

        try {
            roomRepository.delete(room);
        } catch (Exception e) {
            throw new RuntimeException("Không thể xóa phòng vì đã có dữ liệu giao dịch/đánh giá liên quan. Vui lòng chọn cách ẩn/ngừng hoạt động phòng thay vì xóa.");
        }
    }

    @Override
    @Transactional
    public RoomResponse changeRoomStatus(String email, Long id, String statusStr) {
        Room room = roomRepository.findForMediaUpdate(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (!room.getLandlord().getId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu tin đăng phòng trọ này");
        }

        RoomStatus newStatus;
        try {
            newStatus = RoomStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái phòng không hợp lệ");
        }

        if (Boolean.TRUE.equals(room.getHiddenByAdmin())) {
            throw new RuntimeException("Tin đang bị quản trị viên ẩn. Vui lòng liên hệ hỗ trợ.");
        }
        if (room.getStatus() == RoomStatus.INACTIVE) {
            throw new RuntimeException("Không thể chuyển trạng thái phòng đã ngừng hoạt động");
        }

        if (user.getRole() != UserRole.ADMIN) {
            if (newStatus == RoomStatus.DISPLAYING && user.getReputationScore() < 40)
                throw new ra.demo.exception.CustomException("Điểm uy tín dưới 40. Vui lòng liên hệ Admin.", 403);
            if (room.getStatus() == RoomStatus.RENTED) {
                throw new RuntimeException("Không thể đổi trạng thái thủ công cho phòng đang có hợp đồng thuê. Vui lòng thanh lý hợp đồng trước.");
            }
            if (newStatus == RoomStatus.RENTED) {
                throw new RuntimeException("Trạng thái Đã thuê chỉ được cập nhật tự động khi ký hợp đồng.");
            }
            if (newStatus == RoomStatus.DISPLAYING) {
                if (user.getStatus() != ra.demo.model.enums.UserStatus.ACTIVE || user.getEkycStatus() != EkycStatus.VERIFIED)
                    throw new RuntimeException("Chỉ tài khoản hoạt động và đã xác minh danh tính mới được đăng tin.");
                identities.requireRecipient(user);
                ContactLeakageFilter.validateListing(room.getRoomName(), room.getDescription(), room.getAddress());
                boolean hasActiveContract = !contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE).isEmpty()
                        || !contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.PENDING_CONFIRM).isEmpty();
                boolean hasConfirmedDeposit = rentalRequestRepository.findAllByRoom(room).stream()
                        .anyMatch(req -> req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED);
                if (hasActiveContract || hasConfirmedDeposit) {
                    throw new RuntimeException("Không thể mở hiển thị phòng đang có hợp đồng hiệu lực hoặc khách đã đặt cọc giữ chỗ.");
                }
            }
        }

        if (rentalRequestRepository.findAllByRoom(room).stream().anyMatch(r ->
                r.paymentOpen() || (r.getHoldStage() != null && r.getStatus() == RequestStatus.DEPOSIT_SUBMITTED)))
            throw new RuntimeException("Vui lòng chờ hoàn tất đối soát cọc trước khi thay đổi trạng thái phòng.");
        leakageAlerts.landlordChangedStatus(room, newStatus, user);
        room.setStatus(newStatus);
        Room updated = roomRepository.save(room);
        return commonRoomService.mapToRoomResponse(updated);
    }

    @Override
    @Transactional
    public RoomResponse addRoomMedia(String email, Long roomId, MultipartFile file, boolean isCover) throws IOException {
        Room room = roomRepository.findForMediaUpdate(roomId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (!room.getLandlord().getId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu tin đăng phòng trọ này");
        }

        if (room.getImages().size() >= 10) {
            throw new RuntimeException("Mỗi phòng có tối đa 10 tệp ảnh và video.");
        }

        boolean video = "video/mp4".equals(file.getContentType()) || "video/webm".equals(file.getContentType());
        String imageUrl = video ? uploadService.uploadRoomVideo(file) : uploadService.uploadImage(file);
        isCover = isCover && !video;
        if (isCover) {
            for (RoomImage img : room.getImages()) {
                if (img.getIsCover()) {
                    img.setIsCover(false);
                    roomImageRepository.save(img);
                }
            }
        }

        RoomImage roomImage = RoomImage.builder()
                .room(room)
                .imageUrl(imageUrl)
                .isCover(isCover)
                .build();

        roomImageRepository.save(roomImage);
        room.getImages().add(roomImage);

        return commonRoomService.mapToRoomResponse(room);
    }

    @Override
    @Transactional
    public void deleteRoomImage(String email, Long imageId) {
        RoomImage image = roomImageRepository.findById(imageId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy hình ảnh phòng"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        if (!image.getRoom().getLandlord().getId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Bạn không sở hữu hình ảnh phòng trọ này");
        }

        Room room = image.getRoom();
        room.getImages().remove(image);
        roomImageRepository.delete(image);
    }

    @Override
    public Page<RoomResponse> getMyListings(String email, Pageable pageable) {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin người dùng"));

        return roomRepository.findAllByLandlord(landlord, pageable).map(commonRoomService::mapToRoomResponse);
    }

    @Override
    public byte[] exportLandlordRoomsToExcel(String email) throws java.io.IOException {
        User landlord = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin chủ trọ"));
        
        List<Room> rooms = roomRepository.findAllByLandlord(landlord);

        try (org.apache.poi.xssf.usermodel.XSSFWorkbook workbook = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
             java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {

            org.apache.poi.xssf.usermodel.XSSFSheet sheet = workbook.createSheet("Danh sách phòng trọ");

            org.apache.poi.ss.usermodel.Row headerRow = sheet.createRow(0);
            String[] headers = {"ID", "Tên Phòng", "Trạng Thái", "Giá (VNĐ)", "Diện Tích (m2)", "Địa Chỉ", "Ngày Tạo"};
            for (int i = 0; i < headers.length; i++) {
                org.apache.poi.ss.usermodel.Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
            }

            int rowIdx = 1;
            for (Room room : rooms) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(room.getId());
                row.createCell(1).setCellValue(room.getRoomName());
                row.createCell(2).setCellValue(room.getStatus().name());
                row.createCell(3).setCellValue(room.getPrice());
                row.createCell(4).setCellValue(room.getArea());
                row.createCell(5).setCellValue(room.getAddress());
                row.createCell(6).setCellValue(room.getCreatedAt() != null ? room.getCreatedAt().toString() : "");
            }

            workbook.write(out);
            return out.toByteArray();
        }
    }
}
