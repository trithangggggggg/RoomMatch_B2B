package ra.demo.model.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import ra.demo.model.entity.Amenity;
import ra.demo.model.entity.RoomImage;
import ra.demo.model.enums.RoomStatus;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomResponse {
    private Long id;
    private Long landlordId;
    private String landlordName;
    private String landlordAvatar;
    private String landlordPhone;
    private boolean landlordContactUnlocked;
    private boolean landlordVerified;
    private int landlordReputationScore;
    private String roomName;
    private boolean sampleListing;
    private String address;
    private Double latitude;
    private Double longitude;
    private Double area;
    private Double price;
    private String description;
    private RoomStatus status;
    private boolean hiddenByAdmin;
    private List<Amenity> amenities;
    private List<RoomImage> images;
    private Double ratingAverage;
    private Integer ratingCount;
    private String roomType;
    private Integer maxCapacity;
    private Integer floorNumber;
    private String roomNumber;
    private Double depositAmount;
    private Double electricityPrice;
    private Double waterPrice;
    private Double internetPrice;
    private Double cleaningFee;
    private Double parkingFee;
    private LocalDateTime createdAt;
}


