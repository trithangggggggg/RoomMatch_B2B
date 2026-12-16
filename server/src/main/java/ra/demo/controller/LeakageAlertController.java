package ra.demo.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.model.dto.response.LeakageAlertResponse;
import ra.demo.model.enums.LeakageStatus;
import ra.demo.model.enums.ViewingFeedback;
import ra.demo.service.common.LeakageAlertService;
import ra.demo.service.common.LeakageEvidenceService;
import ra.demo.util.FileValidationUtils;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class LeakageAlertController {
    private final LeakageAlertService service;

    public record Feedback(ViewingFeedback feedback, String evidenceNote) {}
    public record Appeal(String landlordAppealNote) {}
    public record Resolution(LeakageStatus status, String adminNote) {}

    @PostMapping(value = "/rental-requests/{id}/post-viewing-feedback", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('TENANT')")
    public void feedback(@PathVariable Long id, @RequestParam ViewingFeedback feedback,
                         @RequestParam(required = false) String evidenceNote,
                         @RequestParam(required = false) List<MultipartFile> images) {
        service.feedback(id, feedback, evidenceNote, images);
    }

    @PostMapping(value = "/rental-requests/{id}/post-viewing-feedback", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasRole('TENANT')")
    public void feedbackJson(@PathVariable Long id, @RequestBody Feedback body) {
        service.feedback(id, body.feedback(), body.evidenceNote(), List.of());
    }

    @GetMapping("/landlord/leakage-alerts")
    @PreAuthorize("hasRole('LANDLORD')")
    public Page<LeakageAlertResponse> landlordList(@RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "10") int size) {
        return service.landlordList(pageRequest(page, size));
    }

    @PutMapping(value = "/landlord/leakage-alerts/{id}/appeal", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('LANDLORD')")
    public void appeal(@PathVariable Long id, @RequestParam String landlordAppealNote,
                       @RequestParam(required = false) List<MultipartFile> images) {
        service.appeal(id, landlordAppealNote, images);
    }

    @PutMapping(value = "/landlord/leakage-alerts/{id}/appeal", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasRole('LANDLORD')")
    public void appealJson(@PathVariable Long id, @RequestBody Appeal body) {
        service.appeal(id, body.landlordAppealNote(), List.of());
    }

    @GetMapping("/admin/leakage-alerts")
    @PreAuthorize("hasRole('ADMIN')")
    public Page<LeakageAlertResponse> adminList(@RequestParam(required = false) LeakageStatus status,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "10") int size) {
        return service.adminList(status, pageRequest(page, size));
    }

    @GetMapping("/admin/leakage-alerts/{id}/signed-urls")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<LeakageEvidenceService.SignedImage>> signedUrls(@PathVariable Long id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.signedUrls(id));
    }

    @PutMapping("/admin/leakage-alerts/{id}/open-appeal")
    @PreAuthorize("hasRole('ADMIN')")
    public void openAppeal(@PathVariable Long id) {
        service.openAppeal(id);
    }

    @PutMapping("/admin/leakage-alerts/{id}/resolve")
    @PreAuthorize("hasRole('ADMIN')")
    public void resolve(@PathVariable Long id, @RequestBody Resolution body) {
        service.resolve(id, body.status(), body.adminNote());
    }

    private PageRequest pageRequest(int page, int size) {
        return PageRequest.of(Math.max(0, page), FileValidationUtils.clampPageSize(size), Sort.by("id").descending());
    }
}
