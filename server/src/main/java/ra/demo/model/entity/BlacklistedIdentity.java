package ra.demo.model.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import ra.demo.model.enums.IdentityType;

import java.time.Instant;

@Entity
@Table(name = "blacklisted_identities")
@Getter @Builder @NoArgsConstructor @AllArgsConstructor
public class BlacklistedIdentity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private IdentityType identityType;
    @JsonIgnore
    @Column(nullable = false, unique = true, length = 128)
    private String identityHash;
    @Column(nullable = false, length = 32)
    private String maskedPreview;
    @Column(nullable = false, columnDefinition = "text")
    private String reason;
    @Column(nullable = false)
    private Long originalUserId;
    @Column(nullable = false, length = 150)
    private String bannedByAdmin;
    @CreationTimestamp
    @Column(updatable = false, nullable = false)
    private Instant createdAt;
}
