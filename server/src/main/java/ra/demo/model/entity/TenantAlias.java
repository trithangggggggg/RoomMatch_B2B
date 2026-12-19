package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "tenant_aliases", uniqueConstraints = @UniqueConstraint(columnNames = {"landlord_id", "tenant_id"}))
@Getter
@NoArgsConstructor
public class TenantAlias {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "landlord_id")
    private User landlord;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id")
    private User tenant;

    @Column(nullable = false, length = 60)
    private String nickname;

    public TenantAlias(User landlord, User tenant, String nickname) {
        this.landlord = landlord;
        this.tenant = tenant;
        this.nickname = nickname;
    }

    public void rename(String nickname) { this.nickname = nickname; }
}
