package ra.demo.scheduler;

import java.time.YearMonth;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.PaymentTerms;
import ra.demo.service.common.ReputationService;

@Component
@RequiredArgsConstructor
@Slf4j
public class ReputationScheduler {
    private final UserRepository users;
    private final ReputationService reputation;

    @Scheduled(cron = "0 10 0 1 * *", zone = "Asia/Ho_Chi_Minh")
    public void recoverLastMonth() {
        YearMonth month = YearMonth.now(PaymentTerms.ZONE).minusMonths(1);
        for (Long id : users.recoveryCandidates()) {
            try {
                reputation.recover(id, month);
            } catch (RuntimeException e) {
                log.error("Could not restore landlord reputation for {} in {}", id, month, e);
            }
        }
    }
}
