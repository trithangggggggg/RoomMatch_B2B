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

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select r from RentalRequest r where r.status = :status and r.postViewingFeedback is null and r.landlordCancelledAt is null
        and r.feedbackRemindedAt is null and r.preferredViewingTime <> ''
        and r.preferredViewingTime <= :cutoff order by r.id
        """)
    List<RentalRequest> findDueForFeedback(@Param("status") RequestStatus status, @Param("cutoff") String cutoff);


    @Query("select r.room.id from RentalRequest r where r.id = :id")
    java.util.Optional<Long> roomIdFor(@Param("id") Long id);

    @Query("select r.id from RentalRequest r where r.stageDeadline <= :now and r.status in :statuses")
    List<Long> dueIds(@Param("now") java.time.Instant now, @Param("statuses") List<RequestStatus> statuses);

    long countByTenantAndHoldStageIsNotNullAndStatusIn(User tenant, List<RequestStatus> statuses);
    boolean existsByTenantIdAndRoomIdAndHoldStageIsNotNullAndStatusIn(Long tenantId, Long roomId, List<RequestStatus> statuses);
    boolean existsByTenantIdAndRoomLandlordIdAndHoldStageIsNotNullAndStatusIn(Long tenantId, Long landlordId, List<RequestStatus> statuses);

    Page<RentalRequest> findAllByTenant(User tenant, Pageable pageable);

    @Query("SELECT r FROM RentalRequest r WHERE r.room.landlord = :landlord AND (:status IS NULL OR r.status = :status)")
    Page<RentalRequest> findAllByLandlord(@Param("landlord") User landlord, @Param("status") RequestStatus status, Pageable pageable);

    boolean existsByTenantAndRoomAndStatus(User tenant, Room room, RequestStatus status);
    boolean existsByTenantIdAndRoomIdAndStatusIn(Long tenantId, Long roomId, List<RequestStatus> statuses);
    boolean existsByTenantIdAndRoomLandlordIdAndStatusIn(Long tenantId, Long landlordId, List<RequestStatus> statuses);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    List<RentalRequest> findLockedByRoom(Room room);

    @org.springframework.data.jpa.repository.Query("select coalesce(sum(coalesce(r.depositAmount, :fallback)),0) from RentalRequest r where r.status=:status")
    double sumDeposit(@org.springframework.data.repository.query.Param("status") RequestStatus status, @org.springframework.data.repository.query.Param("fallback") double fallback);

    List<RentalRequest> findAllByRoom(Room room);

    List<RentalRequest> findAllByRoomAndStatus(Room room, RequestStatus status);

    @Query("SELECT r FROM RentalRequest r WHERE " +
           "(:search IS NULL OR LOWER(r.tenant.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(r.room.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))) " +
           "AND (:status IS NULL OR r.status = :status) " +
           "AND (:stage IS NULL OR (r.holdStage = :stage AND r.landlordCancelledAt IS NULL " +
           "AND r.status IN (ra.demo.model.enums.RequestStatus.PENDING, ra.demo.model.enums.RequestStatus.ACCEPTED, " +
           "ra.demo.model.enums.RequestStatus.DEPOSIT_SUBMITTED, ra.demo.model.enums.RequestStatus.DEPOSIT_CONFIRMED)))")
    Page<RentalRequest> searchAllRequestsForAdmin(@Param("search") String search, @Param("status") RequestStatus status,
            @Param("stage") ra.demo.model.enums.HoldStage stage, Pageable pageable);

    long countByStatus(RequestStatus status);

    Page<RentalRequest> findByStatusIn(List<RequestStatus> statuses, Pageable pageable);
}


