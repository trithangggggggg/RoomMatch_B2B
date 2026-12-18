package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Report;
import ra.demo.model.enums.ReportStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

@Repository
public interface ReportRepository extends JpaRepository<Report, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Report> findLockedById(Long id);

    java.util.Optional<Report> findFirstByReporterIdAndRoomIdAndStatusOrderByIdDesc(
            Long reporterId, Long roomId, ReportStatus status);

    Page<Report> findByReporterIdOrderByIdDesc(Long reporterId, Pageable pageable);

    @Query("select count(r) from Room r where r.landlord.id = :owner and r.status = ra.demo.model.enums.RoomStatus.DISPLAYING")
    long countVisibleRooms(@Param("owner") Long owner);

    List<Report> findAllByOrderByCreatedAtDesc();

    @Query("SELECT r FROM Report r WHERE (:status IS NULL OR r.status = :status) AND " +
           "(:search IS NULL OR LOWER(r.reporter.fullName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
           "OR LOWER(r.room.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))")
    Page<Report> searchReports(@Param("search") String search, @Param("status") ReportStatus status, Pageable pageable);
}

