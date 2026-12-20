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
import ra.demo.service.common.ContactAccessService;
import ra.demo.util.ContactLeakageFilter;
import ra.demo.util.RoomPrivacy;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class CommonRoomServiceImpl implements CommonRoomService {

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private ContactAccessService contactAccess;

    @Override
    public RoomResponse getRoomDetails(Long id) {
        Room room = roomRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        if (room.getStatus() == RoomStatus.INACTIVE) {
            throw new RuntimeException("Phòng trọ này đã ngừng hoạt động hoặc đã bị xóa");
        }
        if ((room.getStatus() == RoomStatus.DRAFT || Boolean.TRUE.equals(room.getHiddenByAdmin()))
                && !contactAccess.canViewRoom(room)) {
            throw new RuntimeException("Tin phòng này chưa được công khai.");
        }

        return mapToRoomResponse(room);
    }

    @Override
    public Page<RoomResponse> searchRooms(String search, RoomType roomType, Double priceMin, Double priceMax, Double areaMin, Double areaMax,
            Integer minCapacity, Boolean verifiedOnly, Integer floorMin, Integer floorMax, Double minRating,
            Set<Long> amenityIds, Double lat, Double lng, Double radius, Pageable pageable) {
        search = normalizeSearchTerm(search);

        boolean verified = Boolean.TRUE.equals(verifiedOnly);
        boolean ranked = pageable.getSort().isUnsorted();
        if (ranked) pageable = org.springframework.data.domain.PageRequest.of(pageable.getPageNumber(),
                pageable.getPageSize(), org.springframework.data.domain.Sort.by("createdAt", "id").descending());
        if (minCapacity != null && minCapacity <= 0) minCapacity = null;
        if (minRating != null && minRating <= 0) minRating = null;

        boolean hasAmenities = amenityIds != null && !amenityIds.isEmpty();
        boolean hasLocation = lat != null && lng != null && radius != null;

        Page<Room> page;
        if (!hasAmenities && !hasLocation) {
            page = roomRepository.searchRoomsForTenantSimple(search, roomType, priceMin, priceMax, areaMin, areaMax,
                    minCapacity, verified, floorMin, floorMax, minRating, ranked, pageable);
        } else {
            Long amenityCount = hasAmenities ? (long) amenityIds.size() : 0L;
            if (!hasAmenities) {
                amenityIds = Set.of();
            }
            page = roomRepository.searchRoomsForTenant(search, roomType, priceMin, priceMax, areaMin, areaMax,
                    minCapacity, verified, floorMin, floorMax, minRating, amenityIds, amenityCount, lat, lng, radius, ranked, pageable);
        }

        return mapRoomPage(page);
    }

    private String normalizeSearchTerm(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim().replaceAll("\\s+", " ");
        if (trimmed.isEmpty()) return null;
        String lower = trimmed.toLowerCase(Locale.ROOT);
        return switch (lower) {
            case "tp hcm", "tp.hcm", "tp. hcm", "tphcm", "hcm", "sài gòn", "sai gon", "sg",
                 "ho chi minh", "tp ho chi minh", "tp. ho chi minh", "thành phố hồ chí minh", "tp hồ chí minh" -> "Hồ Chí Minh";
            case "ha noi", "tp ha noi", "tp. ha noi", "tp hà nội", "tp. hà nội", "thành phố hà nội", "hn" -> "Hà Nội";
            case "da nang", "tp da nang", "tp. da nang", "tp đà nẵng", "tp. đà nẵng", "thành phố đà nẵng", "dn" -> "Đà Nẵng";
            case "thu duc", "tp thu duc", "tp. thu duc", "thành phố thủ đức" -> "Thủ Đức";
            case "cau giay", "quan cau giay" -> "Cầu Giấy";
            case "dong da", "quan dong da" -> "Đống Đa";
            case "thanh xuan", "quan thanh xuan" -> "Thanh Xuân";
            case "hai ba trung", "quan hai ba trung", "hbt" -> "Hai Bà Trưng";
            case "ba dinh", "quan ba dinh" -> "Ba Đình";
            case "hoan kiem", "quan hoan kiem" -> "Hoàn Kiếm";
            case "tay ho", "quan tay ho" -> "Tây Hồ";
            case "hoang mai", "quan hoang mai" -> "Hoàng Mai";
            case "long bien", "quan long bien" -> "Long Biên";
            case "ha dong", "quan ha dong" -> "Hà Đông";
            case "nam tu liem", "my dinh" -> "Nam Từ Liêm";
            case "bac tu liem" -> "Bắc Từ Liêm";
            case "binh thanh", "quan binh thanh" -> "Bình Thạnh";
            case "go vap", "quan go vap" -> "Gò Vấp";
            case "tan binh", "quan tan binh" -> "Tân Bình";
            case "phu nhuan", "quan phu nhuan" -> "Phú Nhuận";
            case "q1", "quan 1" -> "Quận 1";
            case "q3", "quan 3" -> "Quận 3";
            case "q7", "quan 7" -> "Quận 7";
            case "q10", "quan 10" -> "Quận 10";
            default -> trimmed;
        };
    }

    private Page<RoomResponse> mapRoomPage(Page<Room> page) {
        List<Long> ids = page.getContent().stream().map(Room::getId).toList();
        Map<Long, long[]> counts = new HashMap<>();
        Map<Long, Double> avgs = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] row : reviewRepository.findReviewStatsByRoomIds(ids)) {
                Long roomId = (Long) row[0];
                long cnt = ((Number) row[1]).longValue();
                double avg = row[2] != null ? ((Number) row[2]).doubleValue() : 0.0;
                counts.put(roomId, new long[]{cnt});
                avgs.put(roomId, avg);
            }
        }
        return page.map(room -> mapRoom(room, false,
                counts.containsKey(room.getId()) ? (int) counts.get(room.getId())[0] : 0,
                avgs.getOrDefault(room.getId(), 0.0)));
    }

    @Override
    public RoomResponse mapToRoomResponse(Room room) {
        return mapRoom(room, contactAccess.canViewRoom(room));
    }

    private RoomResponse mapRoom(Room room, boolean unlocked) {
        long countLong = reviewRepository.countByRoomId(room.getId());
        int count = (int) countLong;
        double avg = count > 0 ? reviewRepository.findAverageRatingByRoomId(room.getId()) : 0.0;
        return mapRoom(room, unlocked, count, avg);
    }

    private RoomResponse mapRoom(Room room, boolean unlocked, int count, double avg) {

        List<Amenity> amenitiesList = new ArrayList<>(room.getAmenities());
        List<RoomImage> imagesList = new ArrayList<>(room.getImages());

        return RoomResponse.builder()
                .id(room.getId())
                .sampleListing(room.isSampleListing())
                .landlordId(room.getLandlord().getId())
                .landlordName(ContactLeakageFilter.mask(room.getLandlord().getFullName()))
                .landlordAvatar(room.getLandlord().getAvatar())
                .landlordContactUnlocked(unlocked)
                .landlordPhone(unlocked ? room.getLandlord().getPhoneNumber() : null)
                .landlordVerified(room.getLandlord().getEkycStatus() == EkycStatus.VERIFIED)
                .landlordReputationScore(room.getLandlord().getReputationScore())
                .roomName(unlocked ? room.getRoomName() : RoomPrivacy.publicText(room.getRoomName(), room.getAddress()))
                .address(unlocked ? room.getAddress() : RoomPrivacy.approximateAddress(room.getAddress()))
                .latitude(room.getLatitude())
                .longitude(room.getLongitude())
                .area(room.getArea())
                .price(room.getPrice())
                .description(unlocked ? room.getDescription() : RoomPrivacy.publicText(room.getDescription(), room.getAddress()))
                .roomType(room.getRoomType() != null ? room.getRoomType().name() : null)
                .maxCapacity(room.getMaxCapacity())
                .floorNumber(room.getFloorNumber())
                .roomNumber(unlocked ? room.getRoomNumber() : null)
                .depositAmount(room.getDepositAmount())
                .electricityPrice(room.getElectricityPrice())
                .waterPrice(room.getWaterPrice())
                .internetPrice(room.getInternetPrice())
                .cleaningFee(room.getCleaningFee())
                .parkingFee(room.getParkingFee())
                .status(room.getStatus())
                .hiddenByAdmin(Boolean.TRUE.equals(room.getHiddenByAdmin()))
                .amenities(amenitiesList)
                .images(imagesList)
                .ratingAverage(avg)
                .ratingCount(count)
                .createdAt(room.getCreatedAt())
                .build();
    }
}
