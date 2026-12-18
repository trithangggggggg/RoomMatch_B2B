package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import ra.demo.model.enums.HoldStage;
import java.time.Instant;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.ViewingFeedback;


@Entity
@Table(name = "rental_requests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RentalRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(length = 24)
    private HoldStage holdStage;
    private Instant stageDeadline;
    private Instant viewingAt;
    private Double depositAmount;
    private LocalDateTime depositConfirmedAt;
    private LocalDateTime landlordCancelledAt;
    @Column(columnDefinition = "TEXT") private String paymentProofUrl;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tenant_id", nullable = false)
    private User tenant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(columnDefinition = "TEXT")
    private String message;

    @Column(name = "preferred_viewing_time", length = 100)
    private String preferredViewingTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "post_viewing_feedback", length = 40)
    private ViewingFeedback postViewingFeedback;

    @Column(name = "feedback_reminded_at")
    private LocalDateTime feedbackRemindedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RequestStatus status;

    @Column(name = "reject_reason")
    private String rejectReason;

    public boolean paymentOpen() {
        return status == RequestStatus.ACCEPTED && holdStage == HoldStage.PAYMENT_DUE
                && stageDeadline != null && Instant.now().isBefore(stageDeadline);
    }

    public boolean blocksNewHold() {
        return status == RequestStatus.DEPOSIT_SUBMITTED || status == RequestStatus.DEPOSIT_CONFIRMED
                || (status == RequestStatus.ACCEPTED && (holdStage == null || paymentOpen()));
    }

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}

