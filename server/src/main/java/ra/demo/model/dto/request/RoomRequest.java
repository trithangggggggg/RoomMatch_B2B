package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

import java.util.Set;

@Data
public class RoomRequest {

    @NotBlank(message = "Tên phòng/khu trọ không được để trống")
    private String roomName;

    @NotBlank(message = "Địa chỉ không được để trống")
    private String address;

    @NotNull(message = "Diện tích không được để trống")
    @Positive(message = "Diện tích phải lớn hơn 0")
    private Double area;

    @NotNull(message = "Giá thuê không được để trống")
    @Positive(message = "Giá thuê phải lớn hơn 0")
    private Double price;

    private String description;

    private Double latitude;

    private Double longitude;

    private Set<Long> amenityIds;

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
}

