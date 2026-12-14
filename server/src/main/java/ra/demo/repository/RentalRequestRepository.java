package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;

import java.util.List;

@Repository
public interface RentalRequestRepository extends JpaRepository<RentalRequest, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<RentalRequest> findLockedById(Long id);


    Page<RentalRequest> findAllByTenant(User tenant, Pageable pageable);

    @Query("SELECT r FROM RentalRequest r WHERE r.room.landlord = :landlord AND (:status IS NULL OR r.status = :status)")
    Page<RentalRequest> findAllByLandlord(@Param("landlord") User landlord, @Param("status") RequestStatus status, Pageable pageable);

    boolean existsByTenantAndRoomAndStatus(User tenant, Room room, RequestStatus status);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    List<RentalRequest> findLockedByRoom(Room room);

    @org.springframework.data.jpa.repository.Query("select coalesce(sum(coalesce(r.depositAmount, :fallback)),0) from RentalRequest r where r.status=:status")
    double sumDeposit(@org.springframework.data.repository.query.Param("status") RequestStatus status, @org.springframework.data.repository.query.Param("fallback") double fallback);

    List<RentalRequest> findAllByRoom(Room room);

    List<RentalRequest> findAllByRoomAndStatus(Room room, RequestStatus status);

    @Query("SELECT r FROM RentalRequest r WHERE " +
           "(:search IS NULL OR LOWER(r.tenant.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(r.room.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))) " +
           "AND (:status IS NULL OR r.status = :status)")
    Page<RentalRequest> searchAllRequestsForAdmin(@Param("search") String search, @Param("status") RequestStatus status, Pageable pageable);

    long countByStatus(RequestStatus status);

    Page<RentalRequest> findByStatusIn(List<RequestStatus> statuses, Pageable pageable);
}


