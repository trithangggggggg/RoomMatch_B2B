package ra.demo.scheduler;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Invoice;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.entity.Room;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.InvoiceRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.service.common.NotificationService;

import java.time.LocalDate;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class InvoiceScheduler {

    private final ContractRepository contractRepository;
    private final InvoiceRepository invoiceRepository;
    private final RoomRepository roomRepository;
    private final NotificationService notificationService;

    /**
     * Chạy mỗi ngày lúc 8h sáng.
     * 1. Nhắc chủ trọ chốt số điện nước (trước 2 ngày đến hạn chu kỳ mới)
     * 2. Đánh dấu hóa đơn quá hạn
     * 3. Tự động hết hạn hợp đồng nếu đã qua endDate
     */
    private static final java.time.ZoneId VN_ZONE = java.time.ZoneId.of("Asia/Ho_Chi_Minh");

    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void dailyInvoiceCheck() {
        log.info("=== [InvoiceScheduler] Bắt đầu quét hóa đơn hàng ngày ===");

        remindLandlordsToUpdateMeters();
        markOverdueInvoices();
        autoExpireContracts();

        log.info("=== [InvoiceScheduler] Hoàn tất quét hóa đơn hàng ngày ===");
    }

    /**
     * Nhắc chủ trọ chốt số điện nước.
     * Logic: Với mỗi hợp đồng ACTIVE, lấy ngày bắt đầu (billingDay).
     * Nếu ngày hôm nay + 2 ngày = billingDay (ngày bắt đầu chu kỳ mới) → gửi thông báo.
     */
    private void remindLandlordsToUpdateMeters() {
        LocalDate today = LocalDate.now(VN_ZONE);
        LocalDate reminderTarget = today.plusDays(2);

        List<Contract> activeContracts = contractRepository.findByStatus(ContractStatus.ACTIVE);

        for (Contract contract : activeContracts) {
            if (contract.getStartDate() == null || !reminderTarget.isAfter(contract.getStartDate())) {
                // Kỳ đầu tiên đã tự động tạo hóa đơn khi ký hợp đồng, chỉ nhắc từ chu kỳ thứ 2 trở đi
                continue;
            }
            if (contract.getEndDate() != null && !reminderTarget.isBefore(contract.getEndDate())) {
                continue;
            }
            int billingDay = contract.getStartDate().getDayOfMonth();
            int maxDay = reminderTarget.lengthOfMonth();
            int targetDay = Math.min(billingDay, maxDay);

            if (reminderTarget.getDayOfMonth() == targetDay) {
                if (invoiceRepository.existsByContractIdAndMonthAndYear(
                        contract.getId(), reminderTarget.getMonthValue(), reminderTarget.getYear())) {
                    continue;
                }
                String roomName = contract.getRoom().getRoomName();
                String roomLabel = roomName != null && roomName.toLowerCase().startsWith("phòng")
                        ? roomName : "Phòng " + roomName;
                log.info("[Nhắc nhở] {} sắp đến hạn thu tiền kỳ {}/{}", roomLabel,
                        reminderTarget.getMonthValue(), reminderTarget.getYear());

                notificationService.sendNotification(
                        contract.getLandlord(),
                        "Sắp đến hạn thu tiền " + roomLabel,
                        roomLabel + " sắp đến hạn thu tiền kỳ " + reminderTarget.getMonthValue() + "/" + reminderTarget.getYear()
                                + " (còn 2 ngày). Vui lòng chốt chỉ số điện nước và tạo hóa đơn.",
                        "/landlord/invoices"
                );
            }
        }
    }

    /**
     * Đánh dấu các hóa đơn UNPAID đã quá hạn nộp thành OVERDUE.
     */
    private void markOverdueInvoices() {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<Invoice> overdueInvoices = invoiceRepository.findByStatusAndDueDateBefore(InvoiceStatus.UNPAID, today);

        for (Invoice invoice : overdueInvoices) {
            invoice.setStatus(InvoiceStatus.OVERDUE);
            invoiceRepository.save(invoice);

            log.info("[Quá hạn] Hóa đơn #{} phòng {} đã quá hạn",
                    invoice.getId(), invoice.getContract().getRoom().getRoomName());

            // Gửi thông báo cho người thuê
            notificationService.sendNotification(
                    invoice.getContract().getTenant(),
                    "Hóa đơn quá hạn",
                    "Hóa đơn phòng " + invoice.getContract().getRoom().getRoomName() + " (Tháng " + invoice.getMonth() + "/" + invoice.getYear() + ") đã quá hạn thanh toán. Vui lòng thanh toán sớm.",
                    "/tenant/invoices"
            );
        }
    }

    /**
     * Tự động hết hạn hợp đồng nếu đã qua endDate
     */
    private void autoExpireContracts() {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<Contract> activeContracts = contractRepository.findByStatus(ContractStatus.ACTIVE);

        for (Contract contract : activeContracts) {
            if (contract.getEndDate() != null && contract.getEndDate().isBefore(today)) {
                contract.setStatus(ContractStatus.EXPIRED);
                contractRepository.save(contract);

                Room room = contract.getRoom();
                boolean hasOtherActive = contractRepository.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE)
                        .stream().anyMatch(c -> !c.getId().equals(contract.getId()));
                boolean landlordActive = contract.getLandlord() != null
                        && contract.getLandlord().getStatus() == ra.demo.model.enums.UserStatus.ACTIVE;
                if (room.getStatus() == RoomStatus.RENTED && !Boolean.TRUE.equals(room.getHiddenByAdmin()) && !hasOtherActive && landlordActive) {
                    room.setStatus(RoomStatus.DISPLAYING);
                    roomRepository.save(room);
                }

                log.info("[Hết hạn] Hợp đồng #{} phòng {} đã hết hạn",
                        contract.getId(), room.getRoomName());

                // Gửi thông báo cho chủ trọ và người thuê
                notificationService.sendNotification(
                        contract.getLandlord(),
                        "Hợp đồng hết hạn",
                        "Hợp đồng phòng " + room.getRoomName() + " đã hết hạn. Trạng thái phòng được chuyển về Đang hiển thị.",
                        "/landlord/contracts"
                );
                notificationService.sendNotification(
                        contract.getTenant(),
                        "Hợp đồng hết hạn",
                        "Hợp đồng phòng " + room.getRoomName() + " đã hết hạn. Cảm ơn bạn đã sử dụng dịch vụ.",
                        "/tenant/contracts"
                );
            }
        }
    }
}
