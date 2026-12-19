package ra.demo.controller.common;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.RentalContact;
import ra.demo.service.common.RentalContactService;
import ra.demo.util.SecurityUtils;

import java.util.List;

@RestController
@RequestMapping("/api/v1/contracts/active-contacts")
@RequiredArgsConstructor
public class RentalContactController {
    private final RentalContactService service;

    @GetMapping
    @PreAuthorize("hasAnyRole('LANDLORD','TENANT')")
    public ResponseEntity<List<RentalContact>> contacts() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(service.contacts(SecurityUtils.getCurrentUser().getUser()));
    }

    record Rename(@NotNull @Size(max = 60) String nickname) {}

    @PutMapping("/{tenantId}/nickname")
    @PreAuthorize("hasRole('LANDLORD')")
    public ResponseEntity<Void> rename(@PathVariable Long tenantId, @Valid @RequestBody Rename request) {
        service.rename(SecurityUtils.getCurrentUser().getUser().getId(), tenantId, request.nickname());
        return ResponseEntity.noContent().build();
    }
}
