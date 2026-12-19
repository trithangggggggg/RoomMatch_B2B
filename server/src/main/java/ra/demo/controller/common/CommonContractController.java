package ra.demo.controller.common;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.common.CommonContractService;

@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class CommonContractController {

    private final CommonContractService commonContractService;

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('LANDLORD', 'TENANT', 'ADMIN')")
    public ResponseEntity<ContractResponse> getContractDetails(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore()).body(commonContractService.getContractDetails(id, authentication.getName()));
    }
}

