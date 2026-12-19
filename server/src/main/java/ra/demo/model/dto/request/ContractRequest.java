package ra.demo.model.dto.request;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

@Data
@JsonIgnoreProperties({"tenantCmnd", "tenantCmndDate", "tenantCmndPlace"})
public class ContractRequest {
    private boolean commercialFeesEnabled;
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

    private String documentStyle;
    private String documentTitle;
    private String customTerms;
    private String landlordInk;
    private java.util.List<String> documentPages;
    private String notes;

    private String landlordDob;
    private String landlordHktt;
    private String landlordCmnd;
    private String landlordCmndDate;
    private String landlordCmndPlace;

    private String tenantDob;
    private String tenantHktt;

    private String floorNumber;
    private String roomNumber;
    private String paymentMethod;
    private Double electricityPrice;
    private Double waterPrice;
}
