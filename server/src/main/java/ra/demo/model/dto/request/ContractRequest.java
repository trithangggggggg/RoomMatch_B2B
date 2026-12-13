package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

@Data
public class ContractRequest {
    @NotNull(message = "ID phòng không được để trống")
    private Long roomId;

    @NotNull(message = "Thông tin khách thuê không được để trống")
    private String tenantEmailOrPhone;

    @NotNull(message = "Ngày bắt đầu không được để trống")
    private LocalDate startDate;

    @NotNull(message = "Ngày kết thúc không được để trống")
    private LocalDate endDate;

    @NotNull(message = "Tiền cọc không được để trống")
    private Double depositAmount;

    @NotNull(message = "Giá thuê hàng tháng không được để trống")
    private Double monthlyRent;

    private String notes;

    private String landlordDob;
    private String landlordHktt;
    private String landlordCmnd;
    private String landlordCmndDate;
    private String landlordCmndPlace;

    private String tenantDob;
    private String tenantHktt;
    private String tenantCmnd;
    private String tenantCmndDate;
    private String tenantCmndPlace;

    private String floorNumber;
    private String roomNumber;
    private String paymentMethod;
    private Double electricityPrice;
    private Double waterPrice;
}
