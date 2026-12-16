package ra.demo.controller.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.service.common.ReputationService;
import ra.demo.util.SecurityUtils;

@RestController
@RequiredArgsConstructor
public class ReputationController {
    private final ReputationService reputation;

    @GetMapping("/api/v1/landlord/reputation")
    @PreAuthorize("hasRole('LANDLORD')")
    public ReputationService.Summary mine() {
        return reputation.summary(SecurityUtils.getCurrentUser().getUser().getId());
    }

    @GetMapping("/api/admin/users/{id}/reputation")
    @PreAuthorize("hasRole('ADMIN')")
    public ReputationService.Summary history(@PathVariable Long id) {
        return reputation.summary(id);
    }
}
