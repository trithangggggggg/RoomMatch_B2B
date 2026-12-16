package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import ra.demo.model.enums.LeakageSeverity;
import ra.demo.model.enums.LeakageStatus;
import ra.demo.model.enums.LeakageTrigger;

import java.time.Instant;

@Entity
@Table(name = "leakage_alerts", indexes = {
        @Index(name = "ix_leakage_landlord", columnList = "landlord_id, id"),
        @Index(name = "ix_leakage_status", columnList = "status, id")
}, uniqueConstraints = @UniqueConstraint(
        name = "uq_leakage_request_trigger", columnNames = {"rental_request_id", "trigger_type"}))
@Getter
@Setter
public class LeakageAlert {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id")
    private Room room;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "landlord_id")
    private User landlord;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id")
    private User tenant;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rental_request_id")
    private RentalRequest rentalRequest;

    @Enumerated(EnumType.STRING)
    @Column(name = "trigger_type", nullable = false, length = 40)
    private LeakageTrigger triggerType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private LeakageSeverity severity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private LeakageStatus status = LeakageStatus.OPEN;

    @Column(name = "evidence_note", columnDefinition = "TEXT")
    private String evidenceNote;

    @Column(name = "evidence_urls", columnDefinition = "TEXT")
    private String evidenceUrls;

    @Column(name = "landlord_appeal_note", columnDefinition = "TEXT")
    private String landlordAppealNote;

    @Column(name = "appeal_deadline_at")
    private Instant appealDeadlineAt;

    @Column(name = "admin_note", columnDefinition = "TEXT")
    private String adminNote;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false, nullable = false)
    private Instant createdAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    public boolean acceptsAppeal(Instant now) {
        return status == LeakageStatus.APPEAL_PENDING && appealDeadlineAt != null && now.isBefore(appealDeadlineAt);
    }

    public boolean readyForDecision(Instant now) {
        return status == LeakageStatus.INVESTIGATING || (status == LeakageStatus.APPEAL_PENDING
                && appealDeadlineAt != null && !now.isBefore(appealDeadlineAt));
    }
}
