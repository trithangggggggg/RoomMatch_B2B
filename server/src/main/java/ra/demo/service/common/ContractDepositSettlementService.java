package ra.demo.service.common;

import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.response.ContractResponse;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.DepositCustodyStatus;
import ra.demo.model.enums.RoomStatus;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;

import static ra.demo.service.common.PaymentTerms.ZONE;

@Service
@Transactional
@RequiredArgsConstructor
public class ContractDepositSettlementService {
    private final ContractRepository contracts;
    private final UserRepository users;
    private final RoomRepository rooms;
    private final NotificationService notifications;
    private final AuditLogService audit;

    private User requireUser(String email) {
        return users.findByEmail(email)
                .orElseThrow(() -> new CustomException("Không tìm thấy tài khoản", 404));
    }

    /**
     * Chủ trọ đề xuất thanh lý & trả cọc hợp đồng.
     * - Nếu khấu trừ = 0 đ (trả đủ 100% cọc cho khách): chuyển thẳng READY_TO_RELEASE để Sàn hoàn ngay.
     * - Nếu khấu trừ > 0 đ: chuyển SETTLEMENT_PROPOSED chờ khách thuê xác nhận hoặc khiếu nại.
     */
    public ContractResponse proposeSettlement(String landlordEmail, Long contractId, Double deductionAmount, String reason) {
        User landlord = requireUser(landlordEmail);
        Contract contract = contracts.findLockedById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        if (!contract.getLandlord().getId().equals(landlord.getId())) {
            throw new CustomException("Bạn không có quyền thanh lý hợp đồng này", 403);
        }
        DepositCustodyStatus custody = contract.getDepositCustodyStatus();
        if (custody != DepositCustodyStatus.HELD_BY_PLATFORM && custody != DepositCustodyStatus.DISPUTED) {
            throw new CustomException("Hợp đồng không có tiền cọc đang được Sàn giữ hộ để đề xuất thanh lý", 409);
        }
        double held = contract.getHeldDepositAmount() == null ? 0.0 : contract.getHeldDepositAmount();
        double deduction = deductionAmount == null ? 0.0 : deductionAmount;
        if (!Double.isFinite(deduction) || deduction < 0 || deduction > held) {
            throw new CustomException("Số tiền khấu trừ phải từ 0 đến " + Math.round(held) + " đ", 400);
        }
        String cleanReason = reason == null ? "" : reason.strip();
        if (deduction > 0 && cleanReason.isBlank()) {
            throw new CustomException("Vui lòng ghi rõ lý do khấu trừ (điện nước tháng cuối, hư hỏng...)", 400);
        }
        if (cleanReason.length() > 1000) {
            throw new CustomException("Lý do tối đa 1.000 ký tự", 400);
        }

        double refund = Math.max(0.0, held - deduction);
        contract.setSettlementDeductionAmount(deduction);
        contract.setSettlementRefundAmount(refund);
        contract.setSettlementReason(cleanReason.isBlank() ? "Phòng nguyên vẹn, hoàn 100% tiền cọc cho khách thuê." : cleanReason);
        contract.setSettlementProposedAt(LocalDateTime.now(ZONE));

        if (deduction == 0.0) {
            contract.setDepositCustodyStatus(DepositCustodyStatus.READY_TO_RELEASE);
            notifyAdmins(contract, "Chủ trọ duyệt trả 100% cọc (" + Math.round(refund) + " đ) cho HĐ #" + contractId);
            notifications.sendNotification(contract.getTenant(), "Chủ trọ xác nhận hoàn 100% cọc",
                    "HĐ #" + contractId + ": Chủ trọ đã xác nhận trả đủ " + Math.round(refund)
                            + " đ tiền cọc. Sàn đang tiến hành chuyển khoản hoàn cọc cho bạn.", "/tenant/contracts");
        } else {
            contract.setDepositCustodyStatus(DepositCustodyStatus.SETTLEMENT_PROPOSED);
            notifications.sendNotification(contract.getTenant(), "Đề xuất thanh lý & trả cọc HĐ #" + contractId,
                    "Chủ trọ đề xuất khấu trừ " + Math.round(deduction) + " đ, hoàn bạn " + Math.round(refund)
                            + " đ. Vui lòng vào mục Hợp đồng xác nhận hoặc khiếu nại.", "/tenant/contracts");
        }

        audit.record(landlordEmail, "PROPOSE_DEPOSIT_SETTLEMENT", "Contract", contractId,
                "Khấu trừ " + Math.round(deduction) + " đ, hoàn khách " + Math.round(refund) + " đ");
        return ContractMapper.forLandlord(contract);
    }

    public ContractResponse tenantConfirmSettlement(String tenantEmail, Long contractId) {
        User tenant = requireUser(tenantEmail);
        Contract contract = contracts.findLockedById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        if (!contract.getTenant().getId().equals(tenant.getId())) {
            throw new CustomException("Bạn không có quyền xác nhận hợp đồng này", 403);
        }
        if (contract.getDepositCustodyStatus() != DepositCustodyStatus.SETTLEMENT_PROPOSED) {
            throw new CustomException("Hợp đồng không ở trạng thái chờ khách xác nhận thanh lý", 409);
        }
        contract.setDepositCustodyStatus(DepositCustodyStatus.READY_TO_RELEASE);
        audit.record(tenantEmail, "TENANT_CONFIRM_DEPOSIT_SETTLEMENT", "Contract", contractId,
                "Khách đồng ý hoàn " + Math.round(contract.getSettlementRefundAmount()) + " đ");
        notifyAdmins(contract, "Khách thuê đã đồng ý thanh lý cọc HĐ #" + contractId + " — Sẵn sàng hoàn cọc");
        notifications.sendNotification(contract.getLandlord(), "Khách đồng ý thanh lý cọc HĐ #" + contractId,
                "Khách thuê đã xác nhận mức thanh lý. Sàn sẽ tiến hành giải ngân/hoàn cọc.", "/landlord/contracts");
        return ContractMapper.forTenantOrAdmin(contract);
    }

    public ContractResponse tenantDisputeSettlement(String tenantEmail, Long contractId, String note) {
        User tenant = requireUser(tenantEmail);
        Contract contract = contracts.findLockedById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        if (!contract.getTenant().getId().equals(tenant.getId())) {
            throw new CustomException("Bạn không có quyền thao tác hợp đồng này", 403);
        }
        if (contract.getDepositCustodyStatus() != DepositCustodyStatus.SETTLEMENT_PROPOSED) {
            throw new CustomException("Chỉ có thể khiếu nại khi chủ trọ vừa đề xuất mức khấu trừ", 409);
        }
        String cleanNote = note == null ? "" : note.strip();
        if (cleanNote.isBlank() || cleanNote.length() > 1000) {
            throw new CustomException("Vui lòng nhập lý do khiếu nại (1 - 1.000 ký tự)", 400);
        }
        contract.setSettlementTenantNote(cleanNote);
        contract.setDepositCustodyStatus(DepositCustodyStatus.DISPUTED);
        audit.record(tenantEmail, "TENANT_DISPUTE_DEPOSIT_SETTLEMENT", "Contract", contractId, cleanNote);
        notifyAdmins(contract, "Tranh chấp thanh lý cọc HĐ #" + contractId + " cần phân xử");
        notifications.sendNotification(contract.getLandlord(), "Khách khiếu nại khấu trừ cọc HĐ #" + contractId,
                "Khách thuê không đồng ý mức khấu trừ. Admin RoomMatch sẽ xem xét và phân xử.", "/landlord/contracts");
        return ContractMapper.forTenantOrAdmin(contract);
    }

    /**
     * Admin xác nhận đã hoàn tất chuyển trả cọc cho Khách thuê (và phần khấu trừ cho Chủ trọ nếu có).
     */
    public ContractResponse adminReleaseDeposit(String adminEmail, Long contractId, Double overrideDeduction, String adminNote) {
        Contract contract = contracts.findLockedById(contractId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));
        DepositCustodyStatus custody = contract.getDepositCustodyStatus();
        if (custody != DepositCustodyStatus.READY_TO_RELEASE && custody != DepositCustodyStatus.DISPUTED
                && custody != DepositCustodyStatus.HELD_BY_PLATFORM) {
            throw new CustomException("Tiền cọc hợp đồng chưa ở trạng thái có thể giải phóng", 409);
        }
        double held = contract.getHeldDepositAmount() == null ? 0.0 : contract.getHeldDepositAmount();
        double deduction = overrideDeduction != null
                ? overrideDeduction
                : (contract.getSettlementDeductionAmount() == null ? 0.0 : contract.getSettlementDeductionAmount());
        if (!Double.isFinite(deduction) || deduction < 0 || deduction > held) {
            throw new CustomException("Số tiền khấu trừ không hợp lệ", 400);
        }
        double refund = Math.max(0.0, held - deduction);
        contract.setSettlementDeductionAmount(deduction);
        contract.setSettlementRefundAmount(refund);
        if (adminNote != null && !adminNote.isBlank()) {
            contract.setSettlementReason(adminNote.strip());
        }
        contract.setDepositCustodyStatus(DepositCustodyStatus.RELEASED);
        contract.setDepositReleasedAt(LocalDateTime.now(ZONE));

        if (contract.getStatus() == ContractStatus.ACTIVE) {
            contract.setStatus(ContractStatus.TERMINATED);
            Room room = rooms.findForMediaUpdate(contract.getRoom().getId()).orElseThrow();
            boolean hasOther = contracts.findByRoomIdAndStatus(room.getId(), ContractStatus.ACTIVE)
                    .stream().anyMatch(c -> !c.getId().equals(contractId));
            if (room.getStatus() == RoomStatus.RENTED && !hasOther) {
                room.setStatus(RoomStatus.TEMPORARILY_HIDDEN);
            }
        }

        String summary = "HĐ #" + contractId + ": Hoàn khách " + Math.round(refund)
                + " đ, trả chủ trọ " + Math.round(deduction) + " đ.";
        audit.record(adminEmail, "RELEASE_CONTRACT_DEPOSIT", "Contract", contractId, summary);
        notifications.sendNotification(contract.getTenant(), "Đã hoàn cọc hợp đồng #" + contractId, summary, "/tenant/contracts");
        notifications.sendNotification(contract.getLandlord(), "Đã tất toán cọc hợp đồng #" + contractId, summary, "/landlord/contracts");
        return ContractMapper.forTenantOrAdmin(contract);
    }

    private void notifyAdmins(Contract contract, String message) {
        users.findByRole(UserRole.ADMIN).forEach(admin ->
                notifications.sendNotification(admin, "Cọc HĐ #" + contract.getId(), message, "/admin/wallet"));
    }
}
