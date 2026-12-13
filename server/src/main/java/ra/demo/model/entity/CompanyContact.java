package ra.demo.model.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
public class CompanyContact {
    public static final long COMPANY_ID = 1L;

    @Id
    @JsonIgnore
    private Long id = COMPANY_ID;

    @Setter @NotBlank @Size(max = 255)
    private String officeAddress = "";

    @Setter @NotBlank @Size(max = 32)
    @Column(length = 32)
    private String contactPhone = "";

    @Setter @NotBlank @Size(max = 255)
    private String operatingHours = "";
}
