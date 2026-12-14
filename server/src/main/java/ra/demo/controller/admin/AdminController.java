package ra.demo.controller.admin;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.dto.response.RentalRequestResponse;
import ra.demo.model.dto.request.RegisterRequest;
import ra.demo.model.dto.request.AdminUpdateUserRequest;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.UserRepository;
import ra.demo.service.AmenityService;
import ra.demo.service.RefreshTokenService;
import ra.demo.service.ReportService;
import ra.demo.service.tenant.ReviewService;
import ra.demo.service.admin.AdminRentalRequestService;
import ra.demo.service.admin.AdminRoomService;
import ra.demo.service.common.UserService;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.repository.ReportRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.service.common.AuditLogService;
import ra.demo.service.common.CommonRentalRequestService;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AdminRoomService roomService;

    @Autowired
    private ReportService reportService;

    @Autowired
    private AmenityService amenityService;

    @Autowired
    private ReviewService reviewService;

    @Autowired
    private AdminRentalRequestService rentalRequestService;

    @Autowired
    private UserService userService;

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private CommonRentalRequestService commonRentalRequestService;

    @Autowired
    private RefreshTokenService refreshTokenService;

    @Autowired
    private AuditLogService auditLogService;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ContractRepository contractRepository;

    @Autowired
    private ReportRepository reportRepository;

    @Autowired
    private ra.demo.service.admin.AdminRevenueService adminRevenueService;

    @org.springframework.beans.factory.annotation.Value("${admin.viewing-deposit:50000}")
    private double viewingDeposit;

    // --- User management ---
    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers(
            @RequestParam(value = "role", required = false) String roleStr,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size) {
        try {
            UserRole role = null;
            if (roleStr != null && !roleStr.isEmpty() && !roleStr.equalsIgnoreCase("ALL")) {
                role = UserRole.valueOf(roleStr.toUpperCase());
            }

            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<User> users = userRepository.searchUsers(role, search, pageable);
            
            // Wipe out passwords
            users.forEach(u -> u.setPassword(null));
            return ResponseEntity.ok(users);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PostMapping("/users")
    public ResponseEntity<?> createUser(@Valid @RequestBody RegisterRequest request) {
        try {
            User user = userService.adminCreateUser(request);
            user.setPassword(null); // hide password
            return ResponseEntity.ok(user);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<?> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody AdminUpdateUserRequest request) {
        try {
            User user = userService.adminUpdateUser(id, request);
            user.setPassword(null);
            return ResponseEntity.ok(user);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/users/{id}/status")
    public ResponseEntity<?> changeUserStatus(
            Principal principal,
            @PathVariable Long id,
            @RequestParam("status") String statusStr) {
        try {
            User currentAdmin = userRepository.findByEmail(principal.getName())
                    .orElseThrow(() -> new RuntimeException("Admin not found"));

            if (currentAdmin.getId().equals(id)) {
                return ResponseEntity.badRequest().body(new ApiResponse(false, "Quản trị viên không được tự khóa tài khoản Admin đang đăng nhập"));
            }

            User user = userRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));

            UserStatus status = UserStatus.valueOf(statusStr.toUpperCase());
            user.setStatus(status);
            userRepository.save(user);

            if (status != UserStatus.ACTIVE) {
                refreshTokenService.deleteByUserId(user.getId());
            }

            auditLogService.record(
                    currentAdmin.getEmail(),
                    "CHANGE_USER_STATUS",
                    "User",
                    user.getId(),
                    "Updated status to " + status.name()
            );

            return ResponseEntity.ok(new ApiResponse(true, "Cập nhật trạng thái người dùng thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- eKYC management ---
    @GetMapping("/ekyc/pending")
    public ResponseEntity<?> getPendingEkyc(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("updatedAt").ascending());
            Page<User> users = userService.getPendingEkyc(pageable);
            
            // Wipe out passwords for safety
            users.forEach(u -> u.setPassword(null));
            return ResponseEntity.ok(users);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/ekyc/review/{userId}")
    public ResponseEntity<?> reviewEkyc(
            Principal principal,
            @PathVariable Long userId,
            @RequestParam("action") String action) {
        try {
            userService.reviewEkyc(principal.getName(), userId, action);
            return ResponseEntity.ok(new ApiResponse(true, "Đã xử lý yêu cầu xác minh danh tính."));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- Room checking ---
    @GetMapping("/rooms")
    public ResponseEntity<?> getAllRooms(
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "landlordId", required = false) Long landlordId,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<RoomResponse> rooms = roomService.searchAllRoomsForAdmin(status, landlordId, search, pageable);
            return ResponseEntity.ok(rooms);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PatchMapping("/rooms/{id}")
    public ResponseEntity<?> updateListing(@PathVariable Long id, @Valid @RequestBody RoomRequest request) {
        try {
            return ResponseEntity.ok(roomService.updateListing(id, request));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/rooms/{id}/status")
    public ResponseEntity<?> changeRoomStatusByAdmin(
            Principal principal,
            @PathVariable Long id,
            @RequestParam("status") String statusStr) {
        try {
            RoomResponse response = roomService.changeRoomStatus(principal.getName(), id, statusStr);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/rooms/{id}/ban-landlord")
    public ResponseEntity<?> deleteRoomAndBanLandlord(Principal principal, @PathVariable Long id) {
        try {
            roomService.deleteRoomAndBanLandlord(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Đã xóa phòng trọ và khóa tài khoản chủ trọ"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- Reports handling ---
    @GetMapping("/reports")
    public ResponseEntity<?> getAllReports(
            Principal principal,
            @RequestParam(value = "status", required = false) ReportStatus status,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<Report> reports = reportService.getAllReports(principal.getName(), search, status, pageable);
            return ResponseEntity.ok(reports);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/reports/{id}")
    public ResponseEntity<?> resolveReport(
            Principal principal,
            @PathVariable Long id,
            @RequestParam("status") String statusStr,
            @RequestParam("note") String note,
            @RequestParam(value = "lockLandlord", required = false) Boolean lockLandlord) {
        try {
            Report report = reportService.resolveReport(principal.getName(), id, statusStr, note, lockLandlord);
            return ResponseEntity.ok(report);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/reports/{id}")
    public ResponseEntity<?> deleteReport(Principal principal, @PathVariable Long id) {
        try {
            reportService.deleteReport(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa báo cáo thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- Amenities CRUD ---
    @PostMapping("/amenities")
    public ResponseEntity<?> createAmenity(Principal principal, @Valid @RequestBody Amenity amenity) {
        try {
            Amenity created = amenityService.createAmenity(principal.getName(), amenity);
            return ResponseEntity.ok(created);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @PutMapping("/amenities/{id}")
    public ResponseEntity<?> updateAmenity(Principal principal, @PathVariable Long id, @Valid @RequestBody Amenity amenity) {
        try {
            Amenity updated = amenityService.updateAmenity(principal.getName(), id, amenity);
            return ResponseEntity.ok(updated);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/amenities/{id}")
    public ResponseEntity<?> deleteAmenity(Principal principal, @PathVariable Long id) {
        try {
            amenityService.deleteAmenity(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa tiện nghi thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- Reviews Management ---
    @GetMapping("/reviews")
    public ResponseEntity<?> getAllReviews(
            Principal principal,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "rating", required = false) Integer rating,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<Review> reviews = reviewService.getAllReviewsForAdmin(principal.getName(), search, rating, pageable);
            return ResponseEntity.ok(reviews);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @DeleteMapping("/reviews/{id}")
    public ResponseEntity<?> deleteReview(Principal principal, @PathVariable Long id) {
        try {
            reviewService.deleteReviewByAdmin(principal.getName(), id);
            return ResponseEntity.ok(new ApiResponse(true, "Xóa đánh giá thành công"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    // --- Rental Requests Management ---
    @GetMapping("/rental-requests")
    public ResponseEntity<?> getAllRentalRequests(
            Principal principal,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "status", required = false) String statusStr,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            RequestStatus status = null;
            if (statusStr != null && !statusStr.isEmpty() && !statusStr.equalsIgnoreCase("ALL")) {
                status = RequestStatus.valueOf(statusStr.toUpperCase());
            }

            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            Page<RentalRequestResponse> requests = rentalRequestService.getAdminRequests(principal.getName(), search, status, pageable);
            return ResponseEntity.ok(requests);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/wallet")
    public ResponseEntity<?> getWalletSummary(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        try {
            long confirmedCount = rentalRequestRepository.countByStatus(RequestStatus.DEPOSIT_CONFIRMED);
            long pendingCount = rentalRequestRepository.countByStatus(RequestStatus.DEPOSIT_SUBMITTED);
            
            Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
            java.util.List<RequestStatus> statuses = java.util.Arrays.asList(RequestStatus.DEPOSIT_CONFIRMED, RequestStatus.DEPOSIT_SUBMITTED, RequestStatus.DISBURSED, RequestStatus.REFUNDED);
            Page<RentalRequest> requests = rentalRequestRepository.findByStatusIn(statuses, pageable);
            
            Page<RentalRequestResponse> history = requests.map(commonRentalRequestService::mapToResponse);
            
            java.util.Map<String, Object> response = new java.util.HashMap<>();
            response.putAll(adminRevenueService.getWalletSummary());
            response.put("confirmedCount", confirmedCount);
            response.put("confirmedAmount", response.get("holdingDepositAmount"));
            response.put("pendingCount", pendingCount);
            response.put("pendingAmount", response.get("pendingDepositAmount"));
            response.put("viewingDeposit", viewingDeposit);
            response.put("history", history);
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/dashboard/summary")
    public ResponseEntity<?> getDashboardSummary() {
        try {
            java.util.Map<String, Object> summary = new java.util.LinkedHashMap<>();
            summary.put("totalUsers", userRepository.count());
            summary.put("totalRooms", roomRepository.count());
            summary.put("totalContracts", contractRepository.count());
            summary.put("totalReports", reportRepository.count());
            long confirmedDeposits = rentalRequestRepository.countByStatus(RequestStatus.DEPOSIT_CONFIRMED);
            long pendingDeposits = rentalRequestRepository.countByStatus(RequestStatus.DEPOSIT_SUBMITTED);
            summary.put("confirmedDepositCount", confirmedDeposits);
            summary.put("pendingDepositCount", pendingDeposits);
            summary.put("confirmedDepositAmount", rentalRequestRepository.sumDeposit(RequestStatus.DEPOSIT_CONFIRMED, viewingDeposit));
            summary.put("pendingDepositAmount", rentalRequestRepository.sumDeposit(RequestStatus.DEPOSIT_SUBMITTED, viewingDeposit));
            return ResponseEntity.ok(summary);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<?> getAuditLogs(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size) {
        try {
            int safeSize = ra.demo.util.FileValidationUtils.clampPageSize(size);
            Pageable pageable = PageRequest.of(Math.max(0, page), safeSize);
            return ResponseEntity.ok(auditLogService.getRecentLogs(pageable));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/revenue/analytics")
    public ResponseEntity<?> getRevenueAnalytics(@RequestParam(value = "year", required = false) Integer year) {
        try {
            return ResponseEntity.ok(adminRevenueService.getRevenueAnalytics(year));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }

    @GetMapping("/revenue/export")
    public ResponseEntity<byte[]> exportRevenueToExcel(@RequestParam(value = "year", required = false) Integer year) {
        try {
            byte[] excelData = adminRevenueService.exportRevenueToExcel(year);
            return ResponseEntity.ok()
                    .header("Content-Disposition", "attachment; filename=Bao_Cao_Vi_Coc_" + (year != null ? year : java.time.LocalDate.now().getYear()) + ".xlsx")
                    .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                    .body(excelData);
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
}



