package ra.demo.controller.admin;

import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.service.admin.*;
import ra.demo.service.common.ContractDepositSettlementService;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPaymentController {
    private final SettlementService payments;
    private final AdminRentalRequestService requests;
    private final ContractDepositSettlementService contractDeposits;

    public record ReleaseDeposit(Double deductionAmount, String note) {}

    @PutMapping("/contracts/{id}/deposit/release")
    public void releaseDeposit(Principal actor, @PathVariable Long id, @RequestBody(required = false) ReleaseDeposit body) {
        contractDeposits.adminReleaseDeposit(actor.getName(), id,
                body == null ? null : body.deductionAmount(),
                body == null ? null : body.note());
    }

    public record Resolution(ra.demo.model.enums.PayoutStatus decision, Double refundAmount, String reason,
                             java.time.LocalDate falseClaimRestrictionThrough) {}

    @PutMapping("/invoices/{id}/resolve-dispute")
    public void resolve(Principal actor, @PathVariable Long id, @RequestBody Resolution body) {
        payments.resolve(actor.getName(), id, body.decision(), body.refundAmount(), body.reason(),
                body.falseClaimRestrictionThrough());
    }

    @PutMapping("/invoices/{id}/refund-before-start")
    public void refundBeforeStart(Principal actor, @PathVariable Long id, @RequestBody Map<String, String> body) {
        payments.refundBeforeStart(actor.getName(), id, body.get("reason"));
    }

    public record Refund(String reason, Boolean verifiedMismatch) {}

    @PutMapping("/rental-requests/{id}/refund-deposit")
    public void refund(Principal actor, @PathVariable Long id, @RequestBody(required=false) Refund body) {
        requests.adminRefundDeposit(actor.getName(), id, body == null ? "Hoàn cọc" : body.reason(),
                body != null && Boolean.TRUE.equals(body.verifiedMismatch()));
    }

    @PutMapping("/invoices/{id}/confirm-platform-payment")
    public void confirm(Principal actor, @PathVariable Long id) {
        payments.confirm(actor.getName(), id, null);
    }

    @PutMapping("/invoices/{id}/disburse-landlord")
    public void disburse(Principal actor, @PathVariable Long id) {
        payments.disburse(actor.getName(), id);
    }
}
