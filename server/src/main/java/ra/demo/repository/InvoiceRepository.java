package ra.demo.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.Invoice;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ra.demo.model.enums.InvoiceStatus;

@Repository
public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    Page<Invoice> findByContractLandlordId(Long landlordId, Pageable pageable);
    Page<Invoice> findByContractTenantId(Long tenantId, Pageable pageable);
    Page<Invoice> findByContractId(Long contractId, Pageable pageable);

    @Query("SELECT i FROM Invoice i WHERE i.contract.landlord.id = :landlordId " +
           "AND (:month IS NULL OR i.month = :month) " +
           "AND (:year IS NULL OR i.year = :year) " +
           "AND (:status IS NULL OR i.status = :status)")
    Page<Invoice> findByFilters(@Param("landlordId") Long landlordId, 
                                @Param("month") Integer month, 
                                @Param("year") Integer year, 
                                @Param("status") InvoiceStatus status, 
                                Pageable pageable);

    java.util.List<Invoice> findByStatusAndDueDateBefore(InvoiceStatus status, java.time.LocalDate date);

    boolean existsByContractIdAndMonthAndYear(Long contractId, Integer month, Integer year);

    java.util.List<Invoice> findByContractLandlordIdAndYear(Long landlordId, Integer year);
}

