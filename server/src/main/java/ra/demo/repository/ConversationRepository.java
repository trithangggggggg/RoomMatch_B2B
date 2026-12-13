package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ra.demo.model.entity.Conversation;

import java.util.List;
import java.util.Optional;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    @Query("SELECT c FROM Conversation c WHERE (c.tenant.id = :userId AND (c.deletedByTenant = false OR c.deletedByTenant IS NULL)) OR (c.landlord.id = :userId AND (c.deletedByLandlord = false OR c.deletedByLandlord IS NULL)) ORDER BY c.updatedAt DESC")
    List<Conversation> findAllByUserIdOrderByUpdatedAtDesc(@Param("userId") Long userId);

    @Query("SELECT c FROM Conversation c WHERE c.tenant.id = :tenantId AND c.landlord.id = :landlordId AND c.room.id = :roomId")
    Optional<Conversation> findByTenantAndLandlordAndRoom(@Param("tenantId") Long tenantId, @Param("landlordId") Long landlordId, @Param("roomId") Long roomId);

    @Query("SELECT c FROM Conversation c WHERE (c.tenant.id = :user1 AND c.landlord.id = :user2) OR (c.tenant.id = :user2 AND c.landlord.id = :user1) ORDER BY c.updatedAt DESC")
    List<Conversation> findConversationsBetweenUsers(@Param("user1") Long user1, @Param("user2") Long user2);
}
