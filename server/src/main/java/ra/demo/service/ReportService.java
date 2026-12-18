package ra.demo.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.ReportRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.time.LocalDateTime;
import ra.demo.exception.CustomException;
import ra.demo.service.common.NotificationService;

@Service
public class ReportService {

    @Autowired
    private ReportRepository reportRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private RefreshTokenService refreshTokenService;

    public record Receipt(Long id, Long roomId, String roomName, String reason, ReportStatus status,
                          String reply, LocalDateTime createdAt, LocalDateTime processedAt, boolean duplicate) {
        static Receipt from(Report r, boolean duplicate) {
            return new Receipt(r.getId(), r.getRoom().getId(), r.getRoom().getRoomName(), r.getReason(),
                    r.getStatus(), r.getPublicReply(), r.getCreatedAt(), r.getProcessedAt(), duplicate);
        }
    }

    public record Decision(ReportStatus status, String note, String internalNote, boolean lockLandlord, Long visibleRooms) {}
    public record Reporter(String fullName, String email) {}
    public record Listing(Long id, String roomName, String address) {}
    public record AdminReport(Long id, Reporter reporter, Listing room, String reason, ReportStatus status,
                              String processingNote, String publicReply, Long processedBy, LocalDateTime processedAt,
                              LocalDateTime createdAt) {
        static AdminReport from(Report r) {
            User user = r.getReporter();
            Room room = r.getRoom();
            return new AdminReport(r.getId(), new Reporter(user.getFullName(), user.getEmail()),
                    new Listing(room.getId(), room.getRoomName(), room.getAddress()), r.getReason(), r.getStatus(),
                    r.getProcessingNote(), r.getPublicReply(), r.getProcessedBy(), r.getProcessedAt(), r.getCreatedAt());
        }
    }

    private User actor(String email, UserRole role) {
        return userRepository.findByEmail(email)
                .filter(u -> u.getStatus() == UserStatus.ACTIVE && u.getRole() == role)
                .orElseThrow(() -> new CustomException("Bạn không có quyền thực hiện thao tác này.", 403));
    }

    private static String required(String text, String name) {
        if (text == null || text.isBlank()) throw new CustomException("Vui lòng nhập " + name + ".");
        if (text.strip().length() > 1000) throw new CustomException("Nội dung tối đa 1.000 ký tự.");
        return text.strip();
    }

    @Transactional
    public Receipt createReport(String email, Long roomId, String reason) {
        User reporter = actor(email, UserRole.TENANT);
        String detail = required(reason, "lý do báo cáo");
        Room room = roomRepository.findForMediaUpdate(roomId)
                .orElseThrow(() -> new CustomException("Không tìm thấy phòng trọ.", 404));
        if (room.getLandlord().getId().equals(reporter.getId()))
            throw new CustomException("Bạn không thể báo cáo tin của mình.");
        var existing = reportRepository.findFirstByReporterIdAndRoomIdAndStatusOrderByIdDesc(
                reporter.getId(), roomId, ReportStatus.PENDING);
        if (existing.isPresent()) return Receipt.from(existing.get(), true);
        if (room.getStatus() != RoomStatus.DISPLAYING)
            throw new CustomException("Tin này không còn hiển thị.", 409);

        Report saved = reportRepository.saveAndFlush(Report.builder().reporter(reporter).room(room)
                .reason(detail).status(ReportStatus.PENDING).build());
        userRepository.findByRole(UserRole.ADMIN).stream().filter(a -> a.getStatus() == UserStatus.ACTIVE)
                .forEach(a -> notificationService.sendNotification(a, "Báo cáo tin đăng mới",
                        "Báo cáo #" + saved.getId() + " về " + room.getRoomName(), "/admin/reports?status=PENDING"));
        return Receipt.from(saved, false);
    }

    @Transactional(readOnly = true)
    public Page<Receipt> history(String email, Pageable page) {
        return reportRepository.findByReporterIdOrderByIdDesc(actor(email, UserRole.TENANT).getId(), page)
                .map(r -> Receipt.from(r, false));
    }

    @Transactional(readOnly = true)
    public Page<AdminReport> getAllReports(String email, String search, ReportStatus status, Pageable pageable) {
        actor(email, UserRole.ADMIN);
        return reportRepository.searchReports(search, status, pageable).map(AdminReport::from);
    }

    @Transactional(readOnly = true)
    public long lockImpact(String email, Long id) {
        actor(email, UserRole.ADMIN);
        var report = reportRepository.findById(id).orElseThrow(() -> new CustomException("Không tìm thấy báo cáo.", 404));
        return reportRepository.countVisibleRooms(report.getRoom().getLandlord().getId());
    }

    @Transactional
    public AdminReport resolveReport(String email, Long id, Decision decision) {
        User admin = actor(email, UserRole.ADMIN);
        Report report = reportRepository.findLockedById(id)
                .orElseThrow(() -> new CustomException("Không tìm thấy báo cáo.", 404));
        if (report.getStatus() != ReportStatus.PENDING)
            throw new CustomException("Báo cáo đã được xử lý. Vui lòng tải lại danh sách.", 409);
        boolean confirmed = decision.status() == ReportStatus.RESOLVED;
        if (!confirmed && (decision.status() != ReportStatus.REJECTED || decision.lockLandlord()))
            throw new CustomException("Chỉ được khóa chủ trọ khi xác nhận vi phạm.");
        String reply = required(decision.note(), "phản hồi cho người báo cáo");
        report.setStatus(decision.status());
        report.setPublicReply(reply);
        report.setProcessingNote(decision.internalNote() == null || decision.internalNote().isBlank()
                ? null : required(decision.internalNote(), "ghi chú nội bộ"));
        report.setProcessedAt(LocalDateTime.now());
        report.setProcessedBy(admin.getId());

        notificationService.sendNotification(report.getReporter(), "Kết quả báo cáo #" + id,
                (confirmed ? "Đã xác nhận vi phạm. " : "Không xác nhận vi phạm. ") + reply,
                "/tenant/requests?tab=reports");
        if (confirmed) {
            User landlord = report.getRoom().getLandlord();
            if (decision.lockLandlord()) lockOwner(landlord.getId(), decision.visibleRooms());
            notificationService.sendNotification(landlord, decision.lockLandlord() ? "Tài khoản bị khóa" : "Cảnh báo vi phạm",
                    "Trozi đã xác nhận vi phạm ở tin " + report.getRoom().getRoomName()
                            + (decision.lockLandlord() ? ". Các tin đang hiển thị đã được ẩn." : ". Vui lòng kiểm tra lại tin."),
                    "/landlord/rooms");
        }
        return AdminReport.from(report);
    }

    private void lockOwner(Long ownerId, Long expectedCount) {
        User owner = userRepository.findLockedById(ownerId)
                .filter(u -> u.getRole() == UserRole.LANDLORD && u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new CustomException("Không thể khóa tài khoản này.", 409));
        List<Room> visible = roomRepository.findAllByLandlord(owner).stream()
                .filter(r -> r.getStatus() == RoomStatus.DISPLAYING).toList();
        if (expectedCount == null || expectedCount != visible.size())
            throw new CustomException("Số tin hiển thị đã thay đổi. Vui lòng xác nhận lại.", 409);
        owner.setStatus(UserStatus.LOCKED);
        refreshTokenService.deleteByUserId(ownerId);
        visible.forEach(r -> r.setStatus(RoomStatus.INACTIVE));
    }

    @Transactional
    public void deleteReport(String email, Long id) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền xóa báo cáo");
        }

        if (!reportRepository.existsById(id)) {
            throw new RuntimeException("Không tìm thấy báo cáo vi phạm");
        }

        reportRepository.deleteById(id);
    }
}


