package ra.demo.model.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
@Table(name = "platform_settings")
public class PlatformSettings {
    public static final long ID = 1L;
    @Id private Long id;
    @Version private long version;
    @Column(nullable = false) private boolean commercialFeesEnabled;
    @Column(nullable = false) private boolean cashbackEnabled;
    @Column(nullable = false, precision = 5, scale = 4) private BigDecimal cashbackRateOfCommission;
    @Column(nullable = false) private long cashbackMin;
    @Column(nullable = false) private long cashbackMax;
}
