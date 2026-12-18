package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

import java.util.Set;
import java.math.BigDecimal;
import jakarta.validation.constraints.Size;

@Data
public class RoomRequest {

    @NotBlank(message = "Tên phòng/khu trọ không được để trống")
    @Size(max = 255, message = "Tối đa {max} ký tự.")
    private String roomName;

    public void setRoomName(String value) {
        this.roomName = value == null ? null : value.strip();
    }

    @NotBlank(message = "Địa chỉ không được để trống")
    @Size(max = 255, message = "Tối đa {max} ký tự.")
    private String address;

    public void setAddress(String value) {
        this.address = value == null ? null : value.strip();
    }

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

    private BigDecimal maxCapacity;

    private BigDecimal floorNumber;

    @Size(max = 50, message = "Tối đa {max} ký tự.")
    private String roomNumber;

    public void setRoomNumber(String value) {
        this.roomNumber = value == null ? null : value.strip();
    }

    private Double depositAmount;

    private Double electricityPrice;

    private Double waterPrice;

    private Double internetPrice;

    private Double cleaningFee;

    private Double parkingFee;
}

