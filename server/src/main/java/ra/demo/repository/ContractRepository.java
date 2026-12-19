package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Contract;
import ra.demo.model.dto.response.RentalContact;
import ra.demo.model.enums.ContractStatus;

import java.util.List;

@Repository
public interface ContractRepository extends JpaRepository<Contract, Long> {
    @Query("""
        select new ra.demo.model.dto.response.RentalContact(c.id, c.room.id, c.room.roomName,
            c.monthlyRent, c.tenant.id, c.tenant.fullName, a.nickname)
        from Contract c left join TenantAlias a on a.landlord = c.landlord and a.tenant = c.tenant
        where c.landlord.id = :id and c.status = ra.demo.model.enums.ContractStatus.ACTIVE
        order by c.id desc
        """)
    List<RentalContact> contactsForLandlord(@Param("id") Long id);

    @Query("""
        select new ra.demo.model.dto.response.RentalContact(c.id, c.room.id, c.room.roomName,
            c.monthlyRent, c.landlord.id, c.landlord.fullName, cast(null as string))
        from Contract c where c.tenant.id = :id and c.status = ra.demo.model.enums.ContractStatus.ACTIVE
        order by c.id desc
        """)
    List<RentalContact> contactsForTenant(@Param("id") Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Contract> findLockedById(Long id);

    @Query("""
            select c from Contract c where (:status is null or c.status = :status)
            and (:term = '' or cast(c.id as string) = :term or
              lower(c.room.roomName) like lower(concat('%', :term, '%')) or
              lower(c.roomNumber) like lower(concat('%', :term, '%')) or
              lower(c.tenant.fullName) like lower(concat('%', :term, '%')) or
              lower(c.landlord.fullName) like lower(concat('%', :term, '%')))
            """)
    Page<Contract> searchForAdmin(ContractStatus status, String term, Pageable pageable);

    Page<Contract> findByLandlordId(Long landlordId, Pageable pageable);
    Page<Contract> findByTenantId(Long tenantId, Pageable pageable);
    List<Contract> findByRoomIdAndStatus(Long roomId, ContractStatus status);
    boolean existsByRoomIdAndCreatedAtBetween(Long roomId, java.time.LocalDateTime from, java.time.LocalDateTime to);
    List<Contract> findByTenantIdAndRoomId(Long tenantId, Long roomId);
    List<Contract> findByStatus(ContractStatus status);
    boolean existsByLandlordIdAndStatus(Long landlordId, ContractStatus status);
    boolean existsByTenantIdAndRoomIdAndStatus(Long tenantId, Long roomId, ContractStatus status);
    boolean existsByTenantIdAndLandlordIdAndStatus(Long tenantId, Long landlordId, ContractStatus status);
}
