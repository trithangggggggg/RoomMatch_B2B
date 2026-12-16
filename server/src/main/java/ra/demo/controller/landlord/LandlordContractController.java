package ra.demo.controller.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.security.CustomUserDetails;
import ra.demo.service.landlord.LandlordContractService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class LandlordContractController {

    private final LandlordContractService landlordContractService;
    private final ra.demo.service.common.PlatformSettingsService settings;

    @GetMapping("/landlord/fees")
    @PreAuthorize("hasRole('LANDLORD')")
    public java.util.Map<String, Boolean> fees() {
        return java.util.Map.of("commercialFeesEnabled", settings.current().isCommercialFeesEnabled());
    }

    @PostMapping("/landlord")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<ContractResponse> createContract(@AuthenticationPrincipal CustomUserDetails userDetails, @Valid @RequestBody ContractRequest request) {
        Long userId = userDetails.getUser().getId();
        return ResponseEntity.ok(landlordContractService.createContract(userId, request));
    }

    @GetMapping("/landlord")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<Page<ContractResponse>> getLandlordContracts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(landlordContractService.getLandlordContracts(userId, pageable));
    }

    @PutMapping("/{id}/terminate")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<Void> terminateContract(@PathVariable Long id, @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        landlordContractService.terminateContract(userId, id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<Void> deleteContract(@PathVariable Long id, @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long userId = userDetails.getUser().getId();
        landlordContractService.deleteContract(userId, id);
        return ResponseEntity.noContent().build();
    }
}
