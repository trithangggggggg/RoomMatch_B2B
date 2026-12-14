package ra.demo.service.common;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.springframework.util.StringUtils;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.*;

public final class PaymentTerms {
    private PaymentTerms() {}

    public static void requireBank(User owner) {
        if (!StringUtils.hasText(owner.getBankName()) || !StringUtils.hasText(owner.getBankAccountNumber())
                || !StringUtils.hasText(owner.getBankAccountName())) {
            throw new CustomException("Vui lòng cập nhật thông tin tài khoản ngân hàng trong Hồ sơ cá nhân trước khi tạo hợp đồng/hóa đơn.", 400);
        }
    }

    public static double rate(LocalDate start, LocalDate end) {
        long months = ChronoUnit.MONTHS.between(start, end);
        if (ChronoUnit.DAYS.between(start.plusMonths(months), end) >= 15) months++;
        return months >= 24 ? .10 : months >= 12 ? .08 : months >= 9 ? .07 : months >= 6 ? .06 : .05;
    }

    public static void firstInvoice(Invoice invoice, RentalRequest request, double fallback) {
        Contract contract = invoice.getContract();
        double rent = contract.getMonthlyRent();
        double credit = request == null ? 0 : request.getDepositAmount() == null ? fallback : request.getDepositAmount();
        double deposit = Math.max(0, (contract.getDepositAmount() == null ? 0 : contract.getDepositAmount()) - credit);
        double rate = rate(contract.getStartDate(), contract.getEndDate());
        double commission = Math.round(rent * rate);
        invoice.setIsFirstInvoice(true);
        invoice.setPaymentRecipient("PLATFORM");
        invoice.setViewingRequestId(request == null ? null : request.getId());
        invoice.setViewingDepositCredit(credit);
        invoice.setRoomFee(rent);
        invoice.setDepositFee(deposit);
        invoice.setTotalAmount(deposit + rent);
        invoice.setPlatformCommissionRate(rate);
        invoice.setPlatformCommissionAmount(commission);
        invoice.setLandlordPayoutAmount(Math.max(0, invoice.getTotalAmount() + credit - commission));
        invoice.setPayoutStatus("PENDING");
    }
}
