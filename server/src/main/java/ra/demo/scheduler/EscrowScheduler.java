package ra.demo.scheduler;

import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ra.demo.repository.InvoiceRepository;
import ra.demo.service.admin.SettlementService;

@Component
@RequiredArgsConstructor
@Slf4j
public class EscrowScheduler {
    private final InvoiceRepository invoices;
    private final SettlementService settlement;

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "${app.escrow.unlock-cron:0 * * * * *}", zone = "Asia/Ho_Chi_Minh")
    public void unlockDueInvoices() {
        for (Long id : invoices.findUnlockCandidates(Instant.now())) {
            try {
                // Each invoice gets its own transaction, lock and fresh eligibility check.
                settlement.unlockIfDue(id);
            } catch (RuntimeException e) {
                log.error("Could not unlock invoice {}, retrying on the next run", id, e);
            }
        }
    }
}
