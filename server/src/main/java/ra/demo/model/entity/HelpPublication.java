package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Table(name = "help_publications")
public class HelpPublication {
    @Id
    private Long id = 1L;

    @Version
    private Long version;

    @Setter
    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;
}
