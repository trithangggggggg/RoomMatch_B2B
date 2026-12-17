package ra.demo.repository;

import ra.demo.model.enums.RoomType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Room;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.entity.User;

import java.util.List;
import java.util.Set;

@Repository
public interface RoomRepository extends JpaRepository<Room, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Room r WHERE r.id = :id")
    java.util.Optional<Room> findForMediaUpdate(@Param("id") Long id);

    List<Room> findTop6ByStatusOrderByCreatedAtDescIdDesc(RoomStatus status);

    List<Room> findAllByLandlord(User landlord);
    boolean existsByLandlordIdAndStatusInAndCreatedAtBefore(Long id, List<RoomStatus> statuses, java.time.LocalDateTime end);

    Page<Room> findAllByLandlord(User landlord, Pageable pageable);

    @Query("SELECT r FROM Room r WHERE " +
            "(:status IS NULL OR r.status = :status) AND " +
            "(:landlordId IS NULL OR r.landlord.id = :landlordId) AND " +
            "(:search IS NULL OR LOWER(r.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) " +
            "OR LOWER(r.address) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))")
    Page<Room> searchAllRooms(@Param("status") RoomStatus status,
                              @Param("landlordId") Long landlordId,
                              @Param("search") String search,
                              Pageable pageable);

    String TENANT_FILTERS = """
            r.status = 'DISPLAYING' AND r.landlord.status = ra.demo.model.enums.UserStatus.ACTIVE
            AND (:roomType IS NULL OR r.roomType = :roomType)
            AND (CAST(:search AS string) IS NULL
                OR LOWER(r.address) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                OR LOWER(r.roomName) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            AND (:priceMin IS NULL OR r.price >= :priceMin)
            AND (:priceMax IS NULL OR r.price <= :priceMax)
            AND (:areaMin IS NULL OR r.area >= :areaMin)
            AND (:areaMax IS NULL OR r.area <= :areaMax)
            AND (CAST(:minCapacity AS integer) IS NULL OR r.maxCapacity >= :minCapacity)
            AND (:verifiedOnly = false OR r.landlord.ekycStatus = ra.demo.model.enums.EkycStatus.VERIFIED)
            AND (CAST(:floorMin AS integer) IS NULL OR r.floorNumber >= :floorMin)
            AND (CAST(:floorMax AS integer) IS NULL OR r.floorNumber <= :floorMax)
            AND (CAST(:minRating AS double) IS NULL OR
                (SELECT COALESCE(AVG(rv.rating), 0.0) FROM Review rv WHERE rv.room.id = r.id) >= :minRating)
            """;

    // Rank the complete filtered set before pagination. Freshness fades linearly over 30 days.
    // Pageable adds deterministic ties or the explicit sort when the ranking term is constant.
    String RANKING = """
             order by case when :ranked = true then
               0.55 * greatest(0.0, least(1.0, 1.0 - timestampdiff(minute, r.createdAt, local datetime) / 43200.0))
             + 0.30 * (case when r.landlord.reputationScore >= 70 then r.landlord.reputationScore / 100.0 else 0.0 end)
             + 0.15 * (case when r.landlord.ekycStatus = ra.demo.model.enums.EkycStatus.VERIFIED
                         and r.landlord.ekycVerifiedAt <= local datetime
                         and r.landlord.ekycVerifiedAt > local datetime - 30 day then 1.0 else 0.0 end)
             else 0.0 end desc
            """;

    @Query("SELECT r FROM Room r WHERE " + TENANT_FILTERS +
            "AND " +
            "(:amenityCount IS NULL OR :amenityCount = 0L OR " +
            "  (SELECT COUNT(DISTINCT am.id) FROM Room rm JOIN rm.amenities am WHERE rm.id = r.id AND am.id IN :amenityIds) = :amenityCount) AND " +
            "(:lat IS NULL OR :lng IS NULL OR :radius IS NULL OR " +
            "  (r.latitude IS NOT NULL AND r.longitude IS NOT NULL AND " +
            "  (6371 * acos(greatest(-1.0, least(1.0, cos(radians(:lat)) * cos(radians(r.latitude)) * cos(radians(r.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(r.latitude)))))) <= :radius))" + RANKING)
    Page<Room> searchRoomsForTenant(@Param("search") String search, @Param("roomType") RoomType roomType,
                                    @Param("priceMin") Double priceMin,
                                    @Param("priceMax") Double priceMax,
                                    @Param("areaMin") Double areaMin,
                                    @Param("areaMax") Double areaMax,
                                    @Param("minCapacity") Integer minCapacity,
                                    @Param("verifiedOnly") boolean verifiedOnly,
                                    @Param("floorMin") Integer floorMin,
                                    @Param("floorMax") Integer floorMax,
                                    @Param("minRating") Double minRating,
                                    @Param("amenityIds") Set<Long> amenityIds,
                                    @Param("amenityCount") Long amenityCount,
                                    @Param("lat") Double lat,
                                    @Param("lng") Double lng,
                                    @Param("radius") Double radius,
                                    @Param("ranked") boolean ranked,
                                    Pageable pageable);

    @Query("SELECT r FROM Room r WHERE " + TENANT_FILTERS + RANKING)
    Page<Room> searchRoomsForTenantSimple(@Param("search") String search, @Param("roomType") RoomType roomType,
                                          @Param("priceMin") Double priceMin,
                                          @Param("priceMax") Double priceMax,
                                          @Param("areaMin") Double areaMin,
                                          @Param("areaMax") Double areaMax,
                                          @Param("minCapacity") Integer minCapacity,
                                          @Param("verifiedOnly") boolean verifiedOnly,
                                          @Param("floorMin") Integer floorMin,
                                          @Param("floorMax") Integer floorMax,
                                          @Param("minRating") Double minRating,
                                          @Param("ranked") boolean ranked,
                                          Pageable pageable);
}


