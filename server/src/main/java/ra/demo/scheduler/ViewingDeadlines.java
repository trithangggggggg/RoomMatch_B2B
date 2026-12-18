package ra.demo.scheduler;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.service.common.ViewingHoldService;
import java.time.Instant;
import java.util.List;
import static ra.demo.model.enums.RequestStatus.*;

@Component
@RequiredArgsConstructor
public class ViewingDeadlines {
    private final RentalRequestRepository requests;
    private final ViewingHoldService holds;

    @Scheduled(fixedDelay = 60000)
    public void check() {
        requests.dueIds(Instant.now(), List.of(PENDING, ACCEPTED, DEPOSIT_CONFIRMED)).forEach(holds::expire);
    }
}
