package ra.demo.service.admin;

import java.time.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;
import ra.demo.service.common.*;

import static ra.demo.model.enums.PayoutStatus.*;
import static ra.demo.service.common.PaymentTerms.ZONE;

@Service
@Transactional
@RequiredArgsConstructor
public class SettlementService {
    private final InvoiceRepository invoices;
    private final RentalRequestRepository requests;
    private final ContractRepository contracts;
    private final RoomRepository rooms;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AuditLogService audit;
    private final ReputationService reputation;
    private final IdentityService identities;

    private Invoice platform(Long id) {
        Invoice invoice = invoices.findLockedById(id)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));
        if (!"PLATFORM".equals(invoice.getPaymentRecipient()) || !Boolean.TRUE.equals(invoice.getIsFirstInvoice()))
            throw new CustomException("Hóa đơn không thu qua Sàn", 409);
        // Old paid invoices used PENDING for both collection and payout.
        if (invoice.getStatus() == InvoiceStatus.PAID && invoice.getPayoutStatus() == PENDING) {
            hold(invoice);
            if (!canSettle(invoice)) {
                if (invoice.getContract().getStartDate().isAfter(LocalDate.now(ZONE))) reserveFullRefund(invoice);
                freeze(invoice, "Hợp đồng cũ đã ngừng hiệu lực. Cần đối soát kỳ đầu.", Instant.now());
                audit.record("SYSTEM", "LEGACY_ESCROW_REVIEW", "Invoice", id, invoice.getDisputeReason());
            }
        }
        return invoice;
    }

    private void requirePaid(Invoice invoice, PayoutStatus expected) {
        if (invoice.getStatus() != InvoiceStatus.PAID || invoice.getPayoutStatus() != expected)
            throw new CustomException("Hóa đơn không ở trạng thái cho phép thao tác này", 409);
    }

    private void hold(Invoice invoice) {
        var start = invoice.getContract().getStartDate();
        if (start == null) throw new CustomException("Hợp đồng chưa có ngày nhận phòng", 409);
        invoice.setDisbursementUnlockAt(start.atStartOfDay(ZONE).plusHours(48).toInstant());
        invoice.setPayoutStatus(WAITING_CHECKIN);
    }

    private void reserveFullRefund(Invoice invoice) {
        // There is no remaining commission or payment due to the owner, even before the bank refund.
        invoice.setCancelledBeforeStart(true);
        invoice.setLandlordPayoutAmount(0d);
        invoice.setPlatformCommissionAmount(0d);
    }

    private RentalRequest credit(Invoice invoice, RequestStatus expected) {
        var request = requests.findLockedById(invoice.getViewingRequestId())
                .orElseThrow(() -> new CustomException("Không tìm thấy cọc xem phòng", 409));
        var contract = invoice.getContract();
        if (request.getStatus() != expected || !request.getTenant().getId().equals(contract.getTenant().getId())
                || !request.getRoom().getId().equals(contract.getRoom().getId()))
            throw new CustomException("Cọc không khớp hợp đồng", 409);
        return request;
    }

    public void confirm(String actor, Long id, Double transferred) {
        Invoice invoice = platform(id);
        if (invoice.getStatus() == InvoiceStatus.PAID) return;
        if (transferred != null && (!Double.isFinite(transferred) || !transferred.equals(invoice.getTotalAmount()))) return;
        if (invoice.getPayoutStatus() != PENDING || invoice.getStatus() == InvoiceStatus.CANCELLED
                || invoice.getContract().getStatus() != ContractStatus.ACTIVE)
            throw new CustomException("Hợp đồng hoặc hóa đơn không còn hiệu lực", 409);
        if (invoice.getViewingRequestId() != null)
            credit(invoice, RequestStatus.DEPOSIT_CONFIRMED).setStatus(RequestStatus.DISBURSED);
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now(ZONE));
        // Chuyển tiền cọc hợp đồng sang chế độ Sàn giữ hộ đến khi thanh lý
        Contract contract = contracts.findLockedById(invoice.getContract().getId()).orElseThrow();
        double depositHeld = contract.getDepositAmount() == null ? 0.0 : Math.max(0.0, contract.getDepositAmount());
        if (depositHeld > 0) {
            contract.setHeldDepositAmount(depositHeld);
            contract.setDepositCustodyStatus(DepositCustodyStatus.HELD_BY_PLATFORM);
        }
        hold(invoice);
        audit.record(actor, "PLATFORM_PAYMENT", "Invoice", id, "RMHD" + id);
        notifyParties(invoice, "Đã thanh toán kỳ đầu", "Sàn đang giữ tiền phòng kỳ 1 (chờ xác nhận nhận phòng) và bảo chứng tiền cọc hợp đồng đến khi thanh lý.");
    }

    private Invoice tenantInvoice(Long tenantId, Long id) {
        Invoice invoice = platform(id);
        if (!invoice.getContract().getTenant().getId().equals(tenantId))
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        requirePaid(invoice, WAITING_CHECKIN);
        if (!canSettle(invoice))
            throw new CustomException("Hợp đồng không còn hiệu lực", 409);
        return invoice;
    }

    private boolean canSettle(Invoice invoice) {
        // A short lease can expire before the 48-hour hold ends.
        var status = invoice.getContract().getStatus();
        return status == ContractStatus.ACTIVE || status == ContractStatus.EXPIRED;
    }

    public void checkIn(Long tenantId, Long id) {
        Invoice invoice = tenantInvoice(tenantId, id);
        invoice.setCheckedInAt(Instant.now());
        ready(invoice, invoice.getContract().getTenant().getEmail(), "TENANT_CHECK_IN");
    }

    public boolean unlockIfDue(Long id) {
        Invoice invoice = platform(id);
        if (invoice.getStatus() != InvoiceStatus.PAID || invoice.getPayoutStatus() != WAITING_CHECKIN
                || invoice.getDisbursementUnlockAt() == null || Instant.now().isBefore(invoice.getDisbursementUnlockAt())
                || !canSettle(invoice)) return false;
        ready(invoice, "SYSTEM", "AUTO_UNLOCK");
        return true;
    }

    private void ready(Invoice invoice, String actor, String action) {
        requirePaid(invoice, WAITING_CHECKIN);
        invoice.setPayoutStatus(READY_FOR_DISBURSEMENT);
        audit.record(actor, action, "Invoice", invoice.getId(), "READY_FOR_DISBURSEMENT");
        notifyParties(invoice, "Đã mở khóa giải ngân", "Đang chờ Sàn chuyển tiền cho chủ trọ.");
        notifyAdmins(invoice, "Kỳ đầu đủ điều kiện giải ngân");
    }

    public void dispute(Long tenantId, Long id, String reason) {
        Invoice invoice = tenantInvoice(tenantId, id);
        var now = Instant.now();
        if (invoice.getDisbursementUnlockAt() == null || !now.isBefore(invoice.getDisbursementUnlockAt()))
            throw new CustomException("Đã hết thời hạn yêu cầu giữ tiền", 409);
        freeze(invoice, note(reason), now);
        audit.record(invoice.getContract().getTenant().getEmail(), "OPEN_DISPUTE", "Invoice", id, invoice.getDisputeReason());
    }

    private void freeze(Invoice invoice, String reason, Instant now) {
        invoice.setPayoutStatus(DISPUTED);
        invoice.setDisputedAt(now);
        invoice.setSlaDeadlineAt(now.plus(Duration.ofHours(72)));
        invoice.setDisputeReason(reason);
        notifyAdmins(invoice, "Cần xử lý tranh chấp kỳ đầu trong 72 giờ");
        notifyParties(invoice, "Tạm dừng giải ngân", "Sàn đang xử lý yêu cầu giữ tiền kỳ đầu.");
    }

    public void disburse(String actor, Long id) {
        Invoice invoice = platform(id);
        requirePaid(invoice, READY_FOR_DISBURSEMENT);
        if (!canSettle(invoice))
            throw new CustomException("Hợp đồng không còn hiệu lực", 409);
        finish(actor, invoice, DISBURSED, 0, "Đã chuyển đủ tiền cho chủ trọ");
    }

    // Called in the same transaction as landlord termination. Always lock invoice before contract.
    public Contract prepareTermination(Long landlordId, Long contractId) {
        Invoice invoice = invoices.findPlatformId(contractId).map(this::platform).orElse(null);
        Contract contract = contracts.findLockedById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        if (!contract.getLandlord().getId().equals(landlordId))
            throw new CustomException("Bạn không có quyền thao tác trên hợp đồng này", 403);
        if (contract.getStatus() != ContractStatus.ACTIVE)
            throw new CustomException("Chỉ có thể thanh lý hợp đồng đang hiệu lực", 400);
        if (invoice == null) {
            // A concurrent signature may have created the invoice while we waited for the contract lock.
            if (invoices.findPlatformId(contractId).isPresent())
                throw new CustomException("Hợp đồng vừa được ký. Vui lòng tải lại trước khi thanh lý", 409);
            return contract;
        }
        if (invoice.getStatus() == InvoiceStatus.PENDING_CONFIRM)
            throw new CustomException("Sàn cần đối soát khoản khách đã báo chuyển trước khi thanh lý", 409);
        if (invoice.getStatus() != InvoiceStatus.PAID) {
            invoice.setStatus(InvoiceStatus.CANCELLED);
            invoice.setPayoutStatus(NOT_APPLICABLE);
            // The unconsumed viewing deposit can now be refunded separately by Admin.
            invoice.setViewingRequestId(null);
            invoice.setViewingDepositCredit(0d);
            invoice.setLandlordPayoutAmount(0d);
            invoice.setPlatformCommissionAmount(0d);
        } else if (contract.getStartDate().isAfter(LocalDate.now(ZONE))) {
            if (!invoice.getPayoutStatus().held())
                throw new CustomException("Tiền đã được quyết toán. Vui lòng liên hệ Sàn để xử lý", 409);
            reserveFullRefund(invoice);
            if (invoice.getPayoutStatus() != DISPUTED)
                freeze(invoice, "Chủ trọ hủy hợp đồng trước ngày nhận phòng. Cần hoàn 100% kỳ đầu.", Instant.now());
            else notifyAdmins(invoice, "Chủ trọ đã hủy trước ngày nhận phòng. Cần hoàn 100% kỳ đầu");
        } else if (invoice.getPayoutStatus().held()) {
            throw new CustomException("Vui lòng chờ Sàn quyết toán kỳ đầu trước khi thanh lý", 409);
        }
        audit.record(contract.getLandlord().getEmail(), "LANDLORD_TERMINATION", "Invoice", invoice.getId(),
                "Contract #" + contractId + ", " + invoice.getPayoutStatus());
        return contract;
    }

    public void refundBeforeStart(String actor, Long id, String reason) {
        Invoice invoice = platform(id);
        if (invoice.getStatus() != InvoiceStatus.PAID || !invoice.getPayoutStatus().held()
                || !invoice.getContract().getStartDate().isAfter(LocalDate.now(ZONE)))
            throw new CustomException("Chỉ hoàn trước ngày nhận phòng khi Sàn còn giữ tiền", 409);
        reserveFullRefund(invoice);
        finish(actor, invoice, REFUNDED, invoice.grossAmount(), note(reason));
    }

    public void resolve(String actor, Long id, PayoutStatus decision, Double amount, String reason,
                        LocalDate falseClaimRestrictionThrough) {
        Invoice invoice = platform(id);
        requirePaid(invoice, DISPUTED);
        if (Boolean.TRUE.equals(invoice.getCancelledBeforeStart()) && decision != REFUNDED)
            throw new CustomException("Chủ trọ đã hủy trước ngày nhận phòng. Phải hoàn 100% kỳ đầu", 409);
        if (decision != REFUNDED && decision != PARTIALLY_REFUNDED && decision != DISBURSED)
            throw new CustomException("Kết quả xử lý không hợp lệ", 400);
        if (decision == PARTIALLY_REFUNDED && (amount == null || !Double.isFinite(amount)
                || amount != Math.rint(amount) || amount <= 0 || amount >= invoice.grossAmount()))
            throw new CustomException("Số tiền hoàn phải là số nguyên dương nhỏ hơn tổng tiền đang giữ", 400);
        if (decision != PARTIALLY_REFUNDED && amount != null)
            throw new CustomException("Chỉ nhập số tiền khi hoàn một phần", 400);
        if (falseClaimRestrictionThrough != null) {
            if (decision != DISBURSED || falseClaimRestrictionThrough.isBefore(LocalDate.now(ZONE)))
                throw new CustomException("Cần xác minh khiếu nại gian dối và chọn ngày hạn chế hợp lệ", 400);
            invoice.setFalseClaimRestrictionThrough(falseClaimRestrictionThrough);
            var tenant = invoice.getContract().getTenant();
            audit.record(actor, "CONFIRMED_FALSE_CLAIM", "User", tenant.getId(),
                    "RMHD" + id + " · " + falseClaimRestrictionThrough + " · " + note(reason));
            notifications.sendNotification(tenant, "Kết quả xác minh khiếu nại RMHD" + id,
                    "Sàn xác nhận khiếu nại gian dối. Tạm dừng đặt lịch mới đến hết ngày "
                            + falseClaimRestrictionThrough + ". Các lịch và hợp đồng hiện có vẫn được bảo vệ.", "/tenant/invoices");
        }
        finish(actor, invoice, decision, decision == REFUNDED ? invoice.grossAmount()
                : decision == PARTIALLY_REFUNDED ? amount : 0, note(reason));
    }

    // Admin records a completed transfer. Gross includes the viewing credit exactly once.
    private void finish(String actor, Invoice invoice, PayoutStatus decision, double refund, String reason) {
        if (decision == REFUNDED) {
            terminateAndReturnCredit(invoice);
            Contract contract = contracts.findLockedById(invoice.getContract().getId()).orElseThrow();
            contract.setHeldDepositAmount(0.0);
            contract.setDepositCustodyStatus(DepositCustodyStatus.RELEASED);
            contract.setSettlementRefundAmount(contract.getDepositAmount() == null ? 0.0 : contract.getDepositAmount());
            contract.setDepositReleasedAt(LocalDateTime.now(ZONE));
        }
        if (refund > 0) {
            Contract contract = invoice.getContract();
            double heldDeposit = decision == REFUNDED ? 0.0
                    : (contract.getHeldDepositAmount() == null ? 0.0 : contract.getHeldDepositAmount());
            double remainder = invoice.grossAmount() - refund;
            if (remainder < heldDeposit) {
                heldDeposit = Math.max(0.0, remainder);
                Contract locked = contracts.findLockedById(contract.getId()).orElseThrow();
                locked.setHeldDepositAmount(heldDeposit);
            }
            double distributable = Math.max(0.0, remainder - heldDeposit);
            double netFee = Math.min(distributable, invoice.getNetPlatformRevenue());
            invoice.setPlatformCommissionAmount(decision == REFUNDED ? 0d : netFee + invoice.effectiveCashback());
            invoice.setLandlordPayoutAmount(Math.max(0.0, distributable - netFee));
        }
        if (decision != REFUNDED && invoice.getLandlordPayoutAmount() > 0)
            identities.requireRecipient(invoice.getContract().getLandlord());
        invoice.setRefundAmount(refund);
        invoice.setPayoutStatus(decision);
        invoice.setSettlementNote(reason);
        invoice.setPayoutAt(LocalDateTime.now(ZONE));
        reputation.settled(invoice);
        String details = "Hoàn khách " + Math.round(refund) + " đ, trả chủ trọ "
                + Math.round(invoice.getLandlordPayoutAmount()) + " đ.";
        String action = Boolean.TRUE.equals(invoice.getCancelledBeforeStart()) ? "REFUND_BEFORE_START"
                : decision == DISBURSED ? "DISBURSE_LANDLORD" : decision.name();
        audit.record(actor, action, "Invoice", invoice.getId(), details + " " + reason);
        notifyParties(invoice, "Đã quyết toán kỳ đầu", details);
    }

    private void terminateAndReturnCredit(Invoice invoice) {
        Contract contract = contracts.findLockedById(invoice.getContract().getId()).orElseThrow();
        if (invoice.getViewingRequestId() != null)
            credit(invoice, RequestStatus.DISBURSED).setStatus(RequestStatus.REFUNDED);
        if (contract.getStatus() == ContractStatus.ACTIVE) contract.setStatus(ContractStatus.TERMINATED);
        Room room = rooms.findForMediaUpdate(contract.getRoom().getId()).orElseThrow();
        if (room.getStatus() == RoomStatus.RENTED
                && contracts.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE).isEmpty()
                && contracts.findByRoomIdAndStatus(room.getId(), ContractStatus.PENDING_CONFIRM).isEmpty())
            room.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
    }

    private String note(String value) {
        if (value == null || value.isBlank() || value.strip().length() > 1000)
            throw new CustomException("Vui lòng nhập lý do từ 1 đến 1.000 ký tự", 400);
        return value.strip();
    }

    private void notifyParties(Invoice invoice, String title, String message) {
        var contract = invoice.getContract();
        String text = "RMHD" + invoice.getId() + " · " + message;
        notifications.sendNotification(contract.getTenant(), title, text, "/tenant/invoices");
        notifications.sendNotification(contract.getLandlord(), title, text, "/landlord/invoices");
    }

    private void notifyAdmins(Invoice invoice, String message) {
        users.findByRole(UserRole.ADMIN).forEach(admin -> notifications.sendNotification(admin,
                "RMHD" + invoice.getId(), message, "/admin/wallet"));
    }
}
