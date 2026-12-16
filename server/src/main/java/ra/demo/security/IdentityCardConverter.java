package ra.demo.security;

import jakarta.persistence.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import ra.demo.model.entity.User;

@Component
@Converter
@RequiredArgsConstructor
public class IdentityCardConverter implements AttributeConverter<String, String> {
    private final IdentityCrypto crypto;

    @Override public String convertToDatabaseColumn(String card) { return crypto.encrypt(card); }
    @Override public String convertToEntityAttribute(String stored) { return crypto.decrypt(stored); }

    @PrePersist @PreUpdate
    public void indexCard(User user) {
        user.setIdCardHash(crypto.cardHash(user.getIdCardNumber()));
    }
}
