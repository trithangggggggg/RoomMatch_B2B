package ra.demo.service.impl.common;

import ra.demo.model.enums.RoomType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Amenity;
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
    public Page<RoomResponse> searchRooms(String search, RoomType roomType, Double priceMin, Double priceMax, Double areaMin, Double areaMax,
            Integer minCapacity, Boolean verifiedOnly, Integer floorMin, Integer floorMax, Double minRating,
            Set<Long> amenityIds, Double lat, Double lng, Double radius, Pageable pageable) {
        if (search != null && search.trim().isEmpty()) {
            search = null;
        }

        boolean verified = Boolean.TRUE.equals(verifiedOnly);
        if (minCapacity != null && minCapacity <= 0) minCapacity = null;
        if (minRating != null && minRating <= 0) minRating = null;

        boolean hasAmenities = amenityIds != null && !amenityIds.isEmpty();
        boolean hasLocation = lat != null && lng != null && radius != null;

        if (!hasAmenities && !hasLocation) {
            return roomRepository.searchRoomsForTenantSimple(search, roomType, priceMin, priceMax, areaMin, areaMax,
                    minCapacity, verified, floorMin, floorMax, minRating, pageable)
                    .map(this::mapToRoomResponse);
        }

        Long amenityCount = hasAmenities ? (long) amenityIds.size() : 0L;
        if (!hasAmenities) {
            amenityIds = Set.of();
        }

        return roomRepository.searchRoomsForTenant(search, roomType, priceMin, priceMax, areaMin, areaMax,
                minCapacity, verified, floorMin, floorMax, minRating, amenityIds, amenityCount, lat, lng, radius, pageable)
                .map(this::mapToRoomResponse);
    }

    @Override
    public RoomResponse mapToRoomResponse(Room room) {
        long countLong = reviewRepository.countByRoomId(room.getId());
        int count = (int) countLong;
        double avg = count > 0 ? reviewRepository.findAverageRatingByRoomId(room.getId()) : 0.0;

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
