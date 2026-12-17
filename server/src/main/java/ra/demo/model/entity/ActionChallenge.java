package ra.demo.model.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.Instant;

@Entity
@Table(name = "action_challenges")
@Getter
@Setter
public class ActionChallenge {
    @Id
    private String actionKey;
    private String binding;
    private String digest;
    private Instant expiresAt;
    private Instant sentAt;
    private Instant windowStart;
    private int sent;
    private int attempts;
}
