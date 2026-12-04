package ra.demo.repository;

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

    List<Room> findAllByLandlord(User landlord);

    Page<Room> findAllByLandlord(User landlord, Pageable pageable);

    @Query("SELECT r FROM Room r WHERE " +
            "(:status IS NULL OR r.status = :status) AND " +
            "(:landlordId IS NULL OR r.landlord.id = :landlordId) AND " +
            "(:search IS NULL OR LOWER(r.roomName) LIKE LOWER(CONCAT('%', :search, '%')) " +
            "OR LOWER(r.address) LIKE LOWER(CONCAT('%', :search, '%')))")
    Page<Room> searchAllRooms(@Param("status") RoomStatus status,
                              @Param("landlordId") Long landlordId,
                              @Param("search") String search,
                              Pageable pageable);

    @Query("SELECT DISTINCT r FROM Room r LEFT JOIN r.amenities a WHERE " +
            "r.status = 'DISPLAYING' AND " +
            "(:search IS NULL OR LOWER(r.address) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(r.roomName) LIKE LOWER(CONCAT('%', :search, '%'))) AND " +
            "(:priceMin IS NULL OR r.price >= :priceMin) AND " +
            "(:priceMax IS NULL OR r.price <= :priceMax) AND " +
            "(:areaMin IS NULL OR r.area >= :areaMin) AND " +
            "(:areaMax IS NULL OR r.area <= :areaMax) AND " +
            "(:amenityCount IS NULL OR :amenityCount = 0L OR " +
            "  (SELECT COUNT(DISTINCT am.id) FROM Room rm JOIN rm.amenities am WHERE rm.id = r.id AND am.id IN :amenityIds) = :amenityCount) AND " +
            "(:lat IS NULL OR :lng IS NULL OR :radius IS NULL OR " +
            "  (r.latitude IS NOT NULL AND r.longitude IS NOT NULL AND " +
            "  (6371 * acos(cos(radians(:lat)) * cos(radians(r.latitude)) * cos(radians(r.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(r.latitude)))) <= :radius))")
    Page<Room> searchRoomsForTenant(@Param("search") String search,
                                    @Param("priceMin") Double priceMin,
                                    @Param("priceMax") Double priceMax,
                                    @Param("areaMin") Double areaMin,
                                    @Param("areaMax") Double areaMax,
                                    @Param("amenityIds") Set<Long> amenityIds,
                                    @Param("amenityCount") Long amenityCount,
                                    @Param("lat") Double lat,
                                    @Param("lng") Double lng,
                                    @Param("radius") Double radius,
                                    Pageable pageable);
}


