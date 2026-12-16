package ra.demo.controller.admin;

import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.entity.BlacklistedIdentity;
import ra.demo.service.common.IdentityService;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminIdentityController {
    private final IdentityService identities;

    public record Ban(String reason) {}

    @PostMapping("/users/{id}/ban-identity")
    public void ban(Principal actor, @PathVariable Long id, @RequestBody Ban input) {
        identities.ban(actor.getName(), id, input.reason());
    }

    @GetMapping("/blacklist")
    public Page<BlacklistedIdentity> list(@RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return identities.list(PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100), Sort.by("id").descending()));
    }

    @DeleteMapping("/blacklist/{id}")
    public void remove(Principal actor, @PathVariable Long id) {
        identities.remove(actor.getName(), id);
    }
}
