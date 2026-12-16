package ra.demo.model.entity;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;
import ra.demo.model.enums.ReputationEvent;

@Entity
@Table(name = "reputation_logs",
        uniqueConstraints = @UniqueConstraint(name = "uq_reputation_event", columnNames = {"landlord_id", "event_key"}),
        indexes = @Index(name = "ix_reputation_period", columnList = "landlord_id, occurred_at"))
@Getter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReputationLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "landlord_id", nullable = false)
    private Long landlordId;
    private Long tenantId;
    @Column(name = "event_key", nullable = false, length = 80)
    private String eventKey;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ReputationEvent event;
    @Column(nullable = false)
    private int delta;
    @Column(nullable = false)
    private int scoreAfter;
    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;
}
