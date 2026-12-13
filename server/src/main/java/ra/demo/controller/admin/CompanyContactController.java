package ra.demo.controller.admin;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.entity.CompanyContact;
import ra.demo.repository.CompanyContactRepository;

@RestController
@RequestMapping("/api/admin/company-contact")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class CompanyContactController {
    private final CompanyContactRepository repository;

    @GetMapping
    public CompanyContact getContact() {
        return repository.findById(CompanyContact.COMPANY_ID).orElseGet(CompanyContact::new);
    }

    @PutMapping
    public CompanyContact updateContact(@Valid @RequestBody CompanyContact contact) {
        return repository.save(contact);
    }
}
