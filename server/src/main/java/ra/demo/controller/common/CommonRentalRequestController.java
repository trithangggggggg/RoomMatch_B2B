package ra.demo.controller.common;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.service.common.CommonRentalRequestService;

import java.security.Principal;

@RestController
@RequestMapping("/api/rental-requests")
public class CommonRentalRequestController {

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @GetMapping("/{id}")
    public ResponseEntity<?> getRequestById(
            Principal principal,
            @PathVariable Long id) {
        try {
            RentalRequestResponse response = commonRentalRequestService.getRequestById(principal.getName(), id);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}
