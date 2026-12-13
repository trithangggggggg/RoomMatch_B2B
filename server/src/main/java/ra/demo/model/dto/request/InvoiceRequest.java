package ra.demo.model.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class InvoiceRequest {
    @NotNull(message = "ID hợp đồng không được để trống")
    private Long contractId;

    @NotNull(message = "Tháng không được để trống")
    private Integer month;

    @NotNull(message = "Năm không được để trống")
    private Integer year;

    private Double electricityIndex;
    private Double waterIndex;
    
    private Double internetFee;
    private Double serviceFee;
    private Double depositFee;
    private Double additionalFee;
}
