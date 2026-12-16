package ra.demo.controller.common;

import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.common.ContractDepositSettlementService;

@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class ContractDepositController {
    private final ContractDepositSettlementService settlementService;

    public record ProposeRequest(Double deductionAmount, String reason) {}

    @PostMapping("/{id}/deposit/propose-settlement")
    @PreAuthorize("hasRole('LANDLORD')")
    public ContractResponse propose(Principal actor, @PathVariable Long id, @RequestBody(required = false) ProposeRequest body) {
        double deduction = body != null && body.deductionAmount() != null ? body.deductionAmount() : 0.0;
        String reason = body != null ? body.reason() : null;
        return settlementService.proposeSettlement(actor.getName(), id, deduction, reason);
    }

    @PutMapping("/{id}/deposit/tenant-confirm")
    @PreAuthorize("hasRole('TENANT')")
    public ContractResponse tenantConfirm(Principal actor, @PathVariable Long id) {
        return settlementService.tenantConfirmSettlement(actor.getName(), id);
    }

    @PutMapping("/{id}/deposit/tenant-dispute")
    @PreAuthorize("hasRole('TENANT')")
    public ContractResponse tenantDispute(Principal actor, @PathVariable Long id, @RequestBody Map<String, String> body) {
        return settlementService.tenantDisputeSettlement(actor.getName(), id, body == null ? null : body.get("reason"));
    }
}
