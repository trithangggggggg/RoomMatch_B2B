package ra.demo.controller.admin;

import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.entity.AuditLog;
import ra.demo.model.entity.PlatformSettings;
import ra.demo.repository.AuditLogRepository;
import ra.demo.service.common.PlatformSettingsService;

@RestController
@RequestMapping("/api/admin/platform-settings")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPlatformSettingsController {
    private final PlatformSettingsService settings;
    private final AuditLogRepository logs;

    @GetMapping
    public PlatformSettings get() {
        return settings.current();
    }

    @PutMapping
    public PlatformSettings update(Principal actor, @RequestBody PlatformSettingsService.Update input) {
        return settings.update(actor.getName(), input);
    }

    @GetMapping("/cashback-warnings")
    public List<AuditLog> warnings() {
        return logs.findTop20ByActionOrderByIdDesc("CASHBACK_BLOCKED");
    }
}
