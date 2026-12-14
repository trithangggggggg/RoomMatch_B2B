package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;
import org.hibernate.annotations.CreationTimestamp;
import ra.demo.model.enums.*;

@Entity
@Getter
@Setter
@Table(name = "concierge_requests")
public class ConciergeRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ConciergeType type;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ConciergeStatus status = ConciergeStatus.NEW;
    private String requesterName;
    @Column(nullable = false)
    private String contactInfo;
    @Column(columnDefinition = "TEXT")
    private String locationOrLink;
    private String budget;
    @Column(columnDefinition = "TEXT")
    private String note;
    @Column(columnDefinition = "TEXT")
    private String adminNote;
    private Long userId;
    @CreationTimestamp
    private LocalDateTime createdAt;
    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
