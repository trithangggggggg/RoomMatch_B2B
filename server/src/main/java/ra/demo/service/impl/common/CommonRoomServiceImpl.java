package ra.demo.service.impl.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Amenity;
import ra.demo.model.entity.Review;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.RoomImage;
import ra.demo.model.enums.EkycStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.repository.ReviewRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.service.common.CommonRoomService;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
public class CommonRoomServiceImpl implements CommonRoomService {

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ReviewRepository reviewRepository;

    @Override
    public RoomResponse getRoomDetails(Long id) {
        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        if (room.getStatus() == RoomStatus.INACTIVE) {
            throw new RuntimeException("Phòng trọ này đã ngừng hoạt động hoặc đã bị xóa");
        }

        return mapToRoomResponse(room);
    }

    @Override
    public Page<RoomResponse> searchRooms(String search, Double priceMin, Double priceMax, Double areaMin, Double areaMax, Set<Long> amenityIds, Double lat, Double lng, Double radius, Pageable pageable) {
        Long amenityCount = 0L;
        if (amenityIds != null && !amenityIds.isEmpty()) {
            amenityCount = (long) amenityIds.size();
        } else {
            amenityIds = null;
        }

        if (search != null && search.trim().isEmpty()) {
            search = null;
        }

        return roomRepository.searchRoomsForTenant(search, priceMin, priceMax, areaMin, areaMax, amenityIds, amenityCount, lat, lng, radius, pageable)
                .map(this::mapToRoomResponse);
    }

    @Override
    public RoomResponse mapToRoomResponse(Room room) {
        List<Review> reviews = reviewRepository.findAllByRoomIdOrderByCreatedAtDesc(room.getId());
        double avg = 0.0;
        int count = reviews.size();
        if (count > 0) {
            double total = reviews.stream().mapToDouble(Review::getRating).sum();
            avg = total / count;
        }

        List<Amenity> amenitiesList = new ArrayList<>(room.getAmenities());
        List<RoomImage> imagesList = new ArrayList<>(room.getImages());

        return RoomResponse.builder()
                .id(room.getId())
                .landlordId(room.getLandlord().getId())
                .landlordName(room.getLandlord().getFullName())
                .landlordAvatar(room.getLandlord().getAvatar())
                .landlordPhone(room.getLandlord().getPhoneNumber())
                .landlordVerified(room.getLandlord().getEkycStatus() == EkycStatus.VERIFIED)
                .roomName(room.getRoomName())
                .address(room.getAddress())
                .latitude(room.getLatitude())
                .longitude(room.getLongitude())
                .area(room.getArea())
                .price(room.getPrice())
                .description(room.getDescription())
                .roomType(room.getRoomType() != null ? room.getRoomType().name() : null)
                .maxCapacity(room.getMaxCapacity())
                .floorNumber(room.getFloorNumber())
                .roomNumber(room.getRoomNumber())
                .depositAmount(room.getDepositAmount())
                .electricityPrice(room.getElectricityPrice())
                .waterPrice(room.getWaterPrice())
                .internetPrice(room.getInternetPrice())
                .cleaningFee(room.getCleaningFee())
                .parkingFee(room.getParkingFee())
                .status(room.getStatus())
                .amenities(amenitiesList)
                .images(imagesList)
                .ratingAverage(avg)
                .ratingCount(count)
                .createdAt(room.getCreatedAt())
                .build();
    }
}
