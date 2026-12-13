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

    @Transactional
    public Report createReport(String email, Long roomId, String reason) {
        User reporter = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin phòng trọ"));

        Report report = Report.builder()
                .reporter(reporter)
                .room(room)
                .reason(reason)
                .status(ReportStatus.PENDING)
                .build();

        return reportRepository.save(report);
    }

    public Page<Report> getAllReports(String email, String search, ReportStatus status, Pageable pageable) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền truy cập");
        }

        return reportRepository.searchReports(search, status, pageable);
    }

    @Transactional
    public Report resolveReport(String email, Long id, String statusStr, String note, Boolean lockLandlord) {
        User admin = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thông tin tài khoản"));

        if (admin.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Chỉ Admin mới có quyền xử lý báo cáo");
        }

        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy báo cáo vi phạm"));

        ReportStatus newStatus;
        try {
            newStatus = ReportStatus.valueOf(statusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái xử lý báo cáo không hợp lệ");
        }

        report.setStatus(newStatus);
        report.setProcessingNote(note);

        Report saved = reportRepository.save(report);

        // Notify reporter
        notificationService.sendNotification(
                report.getReporter(),
                "Báo cáo vi phạm đã được xử lý",
                "Báo cáo của bạn về phòng trọ: " + report.getRoom().getRoomName() + " đã được Admin xử lý. Kết quả: " + statusStr,
                "/rooms/" + report.getRoom().getId()
        );

        // Notify landlord
        notificationService.sendNotification(
                report.getRoom().getLandlord(),
                "Cảnh báo vi phạm",
                "Phòng trọ của bạn: " + report.getRoom().getRoomName() + " có báo cáo vi phạm được xử lý bởi Admin. Ghi chú: " + note,
                "/landlord/rooms"
        );

        if (Boolean.TRUE.equals(lockLandlord)) {
            User landlord = report.getRoom().getLandlord();
            landlord.setStatus(UserStatus.LOCKED);
            userRepository.save(landlord);
            refreshTokenService.deleteByUserId(landlord.getId());

            List<Room> landlordRooms = roomRepository.findAllByLandlord(landlord);
            for (Room r : landlordRooms) {
                if (r.getStatus() == RoomStatus.DISPLAYING) {
                    r.setStatus(RoomStatus.INACTIVE);
                    roomRepository.save(r);
                }
            }

            notificationService.sendNotification(
                    landlord,
                    "Tài khoản bị khóa",
                    "Tài khoản của bạn đã bị khóa do vi phạm các điều khoản nền tảng. Các phòng trọ đang đăng của bạn cũng đã bị ẩn.",
                    ""
            );
        }

        return saved;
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


