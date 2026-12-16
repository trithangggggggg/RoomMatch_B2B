package ra.demo.config;

import java.sql.Connection;
import java.util.Arrays;
import java.util.stream.Collectors;
import javax.sql.DataSource;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.model.enums.PayoutStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.LeakageStatus;
import ra.demo.model.enums.LeakageSeverity;
import ra.demo.model.enums.LeakageTrigger;
import ra.demo.model.enums.ViewingFeedback;

/**
 * Hibernate ddl-auto=update does not update existing PostgreSQL CHECK constraints
 * when new enum constants (e.g. RequestStatus.DISBURSED, REFUNDED) are added.
 * This runner keeps PostgreSQL enum CHECK constraints synchronized with Java enums on startup.
 */
@Slf4j
@Component
@Order(0)
@RequiredArgsConstructor
public class PostgresEnumConstraintSync implements CommandLineRunner {

    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase().contains("postgresql")) {
                return;
            }
        } catch (Exception e) {
            log.warn("Could not inspect database metadata for enum constraint sync: {}", e.getMessage());
            return;
        }

        syncConstraint("rental_requests", "rental_requests_status_check", "status", RequestStatus.values());
        syncConstraint("invoices", "invoices_status_check", "status", InvoiceStatus.values());
        // Older installations used varchar(20), too short for READY_FOR_DISBURSEMENT.
        Boolean narrow = jdbcTemplate.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema()
                  AND table_name = 'invoices' AND column_name = 'payout_status' AND character_maximum_length < 32)
                """, Boolean.class);
        if (Boolean.TRUE.equals(narrow))
            jdbcTemplate.execute("ALTER TABLE invoices ALTER COLUMN payout_status TYPE varchar(32)");
        syncConstraint("invoices", "invoices_payout_status_check", "payout_status", PayoutStatus.values());
        syncConstraint("contracts", "contracts_status_check", "status", ContractStatus.values());
        syncConstraint("contracts", "contracts_deposit_custody_status_check", "deposit_custody_status",
                ra.demo.model.enums.DepositCustodyStatus.values());
        syncConstraint("rooms", "rooms_status_check", "status", RoomStatus.values());
        syncConstraint("rental_requests", "rental_requests_post_viewing_feedback_check", "post_viewing_feedback", ViewingFeedback.values());
        syncConstraint("leakage_alerts", "leakage_alerts_trigger_type_check", "trigger_type", LeakageTrigger.values());
        syncConstraint("leakage_alerts", "leakage_alerts_status_check", "status", LeakageStatus.values());
        syncConstraint("leakage_alerts", "leakage_alerts_severity_check", "severity", LeakageSeverity.values());
        syncConstraint("blacklisted_identities", "blacklisted_identities_identity_type_check", "identity_type",
                ra.demo.model.enums.IdentityType.values());
        syncConstraint("reputation_logs", "reputation_logs_event_check", "event",
                ra.demo.model.enums.ReputationEvent.values());
    }

    private void syncConstraint(String table, String constraint, String column, Enum<?>[] values) {
        String allowed = Arrays.stream(values)
                .map(v -> "'" + v.name() + "'")
                .collect(Collectors.joining(", "));
        try {
            jdbcTemplate.execute("ALTER TABLE " + table + " DROP CONSTRAINT IF EXISTS " + constraint);
            jdbcTemplate.execute(
                    "ALTER TABLE " + table + " ADD CONSTRAINT " + constraint +
                    " CHECK (" + column + " IN (" + allowed + "))"
            );
            log.info("Synced PostgreSQL check constraint {}.{}", table, constraint);
        } catch (Exception e) {
            log.warn("Skipped syncing constraint {}.{}: {}", table, constraint, e.getMessage());
        }
    }
}
