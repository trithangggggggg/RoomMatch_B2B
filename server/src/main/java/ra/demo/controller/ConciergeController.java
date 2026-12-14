package ra.demo.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import ra.demo.model.entity.ConciergeRequest;
import ra.demo.model.enums.*;
import ra.demo.repository.ConciergeRequestRepository;
import ra.demo.security.CustomUserDetails;
import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class ConciergeController {
    private final ConciergeRequestRepository requests;

    public record Submission(@NotNull ConciergeType type, @Size(max=120) String requesterName,
            @NotBlank @Size(max=80) String contactInfo, @NotBlank @Size(max=2048) String locationOrLink,
            @Size(max=120) String budget, @Size(max=4000) String note) {}
    public record Update(@NotNull ConciergeStatus status, @Size(max=8000) String adminNote) {}

    @PostMapping("/api/public/concierge-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Long> submit(@Valid @RequestBody Submission input,
                                    @AuthenticationPrincipal CustomUserDetails principal) {
        ConciergeRequest item = new ConciergeRequest();
        item.setType(input.type());
        item.setContactInfo(input.contactInfo().strip());
        item.setRequesterName(input.requesterName());
        item.setLocationOrLink(input.locationOrLink().strip());
        item.setBudget(input.budget());
        item.setNote(input.note());
        if (principal != null) item.setUserId(principal.getUser().getId());
        return Map.of("id", requests.save(item).getId());
    }

    @GetMapping("/api/admin/concierge-requests")
    @PreAuthorize("hasRole('ADMIN')")
    public Page<ConciergeRequest> list(@RequestParam(required=false) ConciergeType type,
            @RequestParam(required=false) ConciergeStatus status, @RequestParam(required=false) String search,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="15") int size,
            @RequestParam(defaultValue="0") int days) {
        return requests.search(type, status, search == null ? null : search.strip(),
                days > 0 ? LocalDateTime.now().minusDays(Math.min(days, 365)) : null,
                PageRequest.of(Math.max(0,page), Math.clamp(size,1,100), Sort.by("id").descending()));
    }

    private ConciergeRequest find(Long id) {
        return requests.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PutMapping("/api/admin/concierge-requests/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ConciergeRequest update(@PathVariable Long id, @Valid @RequestBody Update input) {
        var item = find(id);
        item.setStatus(input.status());
        item.setAdminNote(input.adminNote());
        return item;
    }

    @DeleteMapping("/api/admin/concierge-requests/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        requests.delete(find(id));
    }
}
