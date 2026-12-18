package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Review;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Review r where r.id = :id")
    java.util.Optional<Review> findLockedById(@Param("id") Long id);

    List<Review> findAllByRoomIdOrderByCreatedAtDesc(Long roomId);

    @Query("SELECT COALESCE(AVG(r.rating), 0.0) FROM Review r WHERE r.room.id = :roomId")
    Double findAverageRatingByRoomId(@Param("roomId") Long roomId);

    long countByRoomId(Long roomId);

    @Query("SELECT r.room.id, COUNT(r), COALESCE(AVG(r.rating), 0.0) FROM Review r WHERE r.room.id IN :roomIds GROUP BY r.room.id")
    List<Object[]> findReviewStatsByRoomIds(@Param("roomIds") java.util.Collection<Long> roomIds);

    boolean existsByContractId(Long contractId);
    boolean existsByContractIdAndRating(Long contractId, Integer rating);

    @Query("SELECT r FROM Review r WHERE " +
           "(:search IS NULL OR LOWER(r.comment) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(r.tenant.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(r.room.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))) " +
           "AND (:rating IS NULL OR r.rating = :rating)")
    Page<Review> searchReviews(@Param("search") String search, @Param("rating") Integer rating, Pageable pageable);
}

