package ra.demo.controller;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.regex.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.service.admin.*;

@RestController
@RequiredArgsConstructor
public class SepayWebhookController {
    private static final Pattern CODE = Pattern.compile("(?i)(RMHD|LH)([0-9]+)");
    private final SettlementService payments;
    private final AdminRentalRequestService requests;
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private ra.demo.service.common.PlatformBankService platformBankService;
    @Value("${sepay.webhook.api-key:}") private String key;
    @Value("${admin.bank-account-number:}") private String account;

    public record Transfer(String transferType, String content, Double transferAmount, String accountNumber) {}

    @PostMapping("/api/webhooks/sepay")
    public ResponseEntity<?> receive(@RequestHeader(value="Authorization",defaultValue="") String authorization,
                                     @RequestBody(required=false) Transfer transfer) {
        if (key.isBlank() || !MessageDigest.isEqual(("Apikey " + key).getBytes(StandardCharsets.UTF_8),
                authorization.getBytes(StandardCharsets.UTF_8))) return ResponseEntity.status(401).build();
        var ok = ResponseEntity.ok(Map.of("success", true));
        String resolvedAccount = platformBankService != null ? platformBankService.getBankInfo().accountNumber() : account;
        if (transfer == null || !"in".equals(transfer.transferType()) || transfer.content() == null
                || transfer.transferAmount() == null || !Double.isFinite(transfer.transferAmount()) || transfer.transferAmount() <= 0
                || (transfer.accountNumber() != null && resolvedAccount != null && !resolvedAccount.isBlank() && !resolvedAccount.equals(transfer.accountNumber()))) return ok;
        Matcher match = CODE.matcher(transfer.content());
        if (!match.find()) return ok;
        String kind = match.group(1);
        String number = match.group(2);
        if (match.find() || number.length() > 18) return ok;
        Long id = Long.valueOf(number);
        if ("LH".equalsIgnoreCase(kind)) requests.receiveDeposit(id, transfer.transferAmount());
        else payments.confirm("SEPAY", id, transfer.transferAmount());
        return ok;
    }
}
