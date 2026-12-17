package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.User;
import ra.demo.model.enums.UserRole;
import ra.demo.model.enums.EkycStatus;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findLockedById(Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findLockedByEmail(String email);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findLockedByPhoneNumber(String phoneNumber);

    boolean existsByIdCardHashAndStatusAndEkycStatusAndIdNot(String hash,
            ra.demo.model.enums.UserStatus status, EkycStatus verification, Long id);

    List<User> findByRole(UserRole role);
    @Query("select u.id from User u where u.role = ra.demo.model.enums.UserRole.LANDLORD " +
            "and u.status = ra.demo.model.enums.UserStatus.ACTIVE and u.reputationScore < 80")
    List<Long> recoveryCandidates();

    Optional<User> findByEmail(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmail(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    @Query("SELECT u FROM User u WHERE " +
            "u.status != ra.demo.model.enums.UserStatus.SOFT_DELETED AND " +
            "(:role IS NULL OR u.role = :role) AND " +
            "(:search IS NULL OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
            "OR LOWER(u.email) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
            "OR u.phoneNumber LIKE CONCAT('%', CAST(:search AS string), '%'))")
    Page<User> searchUsers(@Param("role") UserRole role, 
                           @Param("search") String search, 
                           Pageable pageable);

    Page<User> findByEkycStatus(EkycStatus status, Pageable pageable);
}


