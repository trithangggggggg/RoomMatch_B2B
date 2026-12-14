package ra.demo.controller.admin;

import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.service.admin.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPaymentController {
    private final SettlementService payments;
    private final AdminRentalRequestService requests;

    @PutMapping("/rental-requests/{id}/refund-deposit")
    public void refund(Principal actor, @PathVariable Long id, @RequestBody(required=false) Map<String,String> body) {
        requests.adminRefundDeposit(actor.getName(), id, body == null ? "Hoàn cọc" : body.getOrDefault("reason","Hoàn cọc"));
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
