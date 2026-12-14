package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@Table(name = "homepage_config")
public class HomepageConfig {
    @Id
    private Long id = 1L;

    @Column(name = "config_json", columnDefinition = "TEXT")
    private String configJson;
    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
