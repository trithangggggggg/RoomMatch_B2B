package ra.demo.controller.admin;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.service.admin.AdminContractService;

@RestController
@RequestMapping("/api/v1/contracts/admin")
@RequiredArgsConstructor
public class AdminContractController {

    private final AdminContractService adminContractService;

    public record NotesUpdate(@jakarta.validation.constraints.NotNull String notes) {}

    @PatchMapping("/{id}/notes")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> updateNotes(@PathVariable Long id, @jakarta.validation.Valid @RequestBody NotesUpdate request) {
        adminContractService.updateNotes(id, request.notes());
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<ContractResponse>> getAdminContracts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        return ResponseEntity.ok(adminContractService.getAdminContracts(pageable));
    }
}
