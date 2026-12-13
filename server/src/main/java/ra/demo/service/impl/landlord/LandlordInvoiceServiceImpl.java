package ra.demo.service.impl.landlord;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.InvoiceRequest;
import ra.demo.model.dto.response.InvoiceResponse;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.Invoice;
import ra.demo.model.entity.User;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.InvoiceStatus;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.InvoiceRepository;
import ra.demo.service.common.NotificationService;
import ra.demo.service.landlord.LandlordInvoiceService;

import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class LandlordInvoiceServiceImpl implements LandlordInvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final ContractRepository contractRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional
    public InvoiceResponse generateInvoice(Long landlordId, InvoiceRequest request) {
        Contract contract = contractRepository.findById(request.getContractId())
                .orElseThrow(() -> new CustomException("Không tìm thấy hợp đồng", 404));

        if (!contract.getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hợp đồng này", 403);
        }

        if (contract.getStatus() != ContractStatus.ACTIVE) {
            throw new CustomException("Chỉ có thể tạo hóa đơn cho hợp đồng đang hiệu lực", 400);
        }

        // Kiểm tra tháng/năm hợp lệ
        if (request.getMonth() == null || request.getMonth() < 1 || request.getMonth() > 12) {
            throw new CustomException("Tháng hóa đơn phải từ 1 đến 12", 400);
        }
        if (request.getYear() == null || request.getYear() < 2000 || request.getYear() > 2100) {
            throw new CustomException("Năm hóa đơn không hợp lệ", 400);
        }

        // Kiểm tra chống trùng lặp hóa đơn theo tháng/năm
        if (invoiceRepository.existsByContractIdAndMonthAndYear(request.getContractId(), request.getMonth(), request.getYear())) {
            throw new CustomException("Hóa đơn tháng " + request.getMonth() + "/" + request.getYear() + " của hợp đồng này đã được tạo trước đó", 400);
        }

        validateInvoiceAmounts(request);

        LocalDate contractStartDate = contract.getStartDate();
        int billingDay = contractStartDate.getDayOfMonth();
        int maxDayInMonth = LocalDate.of(request.getYear(), request.getMonth(), 1).lengthOfMonth();
        int actualBillingDay = Math.min(billingDay, maxDayInMonth);

        LocalDate billingStart = LocalDate.of(request.getYear(), request.getMonth(), actualBillingDay);
        LocalDate billingEnd = billingStart.plusMonths(1).minusDays(1);
        LocalDate dueDate = billingEnd.plusDays(5);

        Invoice invoice = Invoice.builder()
                .contract(contract)
                .status(InvoiceStatus.UNPAID)
                .dueDate(dueDate)
                .billingStartDate(billingStart)
                .billingEndDate(billingEnd)
                .build();

        applyCalculatedFees(invoice, contract, request);

        invoice = invoiceRepository.save(invoice);

        NumberFormat currencyFormat = NumberFormat.getCurrencyInstance(new Locale("vi", "VN"));
        String formattedAmount = currencyFormat.format(invoice.getTotalAmount());

        notificationService.sendNotification(
                contract.getTenant(),
                "Hóa đơn tháng " + request.getMonth() + "/" + request.getYear(),
                "Chủ trọ " + contract.getLandlord().getFullName() + " đã tạo hóa đơn mới cho phòng " + contract.getRoom().getRoomName() + ". Tổng tiền: " + formattedAmount + ". Hạn nộp: " + dueDate + ". Vui lòng kiểm tra và thanh toán.",
                "/tenant/invoices"
        );

        return mapToResponse(invoice);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InvoiceResponse> getLandlordInvoices(Long landlordId, Integer month, Integer year, InvoiceStatus status, Pageable pageable) {
        return invoiceRepository.findByFilters(landlordId, month, year, status, pageable).map(this::mapToResponse);
    }

    @Override
    @Transactional
    public InvoiceResponse updateInvoice(Long landlordId, Long invoiceId, InvoiceRequest request) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        if (!invoice.getContract().getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        }

        if (invoice.getStatus() == InvoiceStatus.PAID || invoice.getStatus() == InvoiceStatus.PENDING_CONFIRM) {
            throw new CustomException("Không thể sửa hóa đơn đã thanh toán hoặc đang chờ xác nhận thanh toán", 400);
        }

        if (request.getMonth() == null || request.getMonth() < 1 || request.getMonth() > 12) {
            throw new CustomException("Tháng hóa đơn phải từ 1 đến 12", 400);
        }
        if (request.getYear() == null || request.getYear() < 2000 || request.getYear() > 2100) {
            throw new CustomException("Năm hóa đơn không hợp lệ", 400);
        }

        Contract contract = invoice.getContract();
        boolean periodChanged = !request.getMonth().equals(invoice.getMonth()) || !request.getYear().equals(invoice.getYear());
        if (periodChanged && invoiceRepository.existsByContractIdAndMonthAndYear(contract.getId(), request.getMonth(), request.getYear())) {
            throw new CustomException("Hóa đơn tháng " + request.getMonth() + "/" + request.getYear() + " của hợp đồng này đã tồn tại", 400);
        }

        validateInvoiceAmounts(request);
        applyCalculatedFees(invoice, contract, request);

        if (periodChanged) {
            int billingDay = contract.getStartDate().getDayOfMonth();
            int maxDayInMonth = LocalDate.of(request.getYear(), request.getMonth(), 1).lengthOfMonth();
            LocalDate billingStart = LocalDate.of(request.getYear(), request.getMonth(), Math.min(billingDay, maxDayInMonth));
            LocalDate billingEnd = billingStart.plusMonths(1).minusDays(1);
            invoice.setBillingStartDate(billingStart);
            invoice.setBillingEndDate(billingEnd);
            invoice.setDueDate(billingEnd.plusDays(5));
        }

        invoice = invoiceRepository.save(invoice);
        return mapToResponse(invoice);
    }

    private void validateInvoiceAmounts(InvoiceRequest request) {
        if ((request.getElectricityIndex() != null && request.getElectricityIndex() < 0) ||
            (request.getWaterIndex() != null && request.getWaterIndex() < 0) ||
            (request.getInternetFee() != null && request.getInternetFee() < 0) ||
            (request.getServiceFee() != null && request.getServiceFee() < 0) ||
            (request.getDepositFee() != null && request.getDepositFee() < 0) ||
            (request.getAdditionalFee() != null && request.getAdditionalFee() < 0)) {
            throw new CustomException("Chỉ số điện nước và các khoản phí không được là số âm", 400);
        }
    }

    private void applyCalculatedFees(Invoice invoice, Contract contract, InvoiceRequest request) {
        Double roomFee = contract.getMonthlyRent() != null ? contract.getMonthlyRent() : 0.0;
        // Ưu tiên đơn giá đã chốt trên Hợp đồng (snapshot), chỉ fallback về Room khi Hợp đồng chưa lưu
        Double ePrice = contract.getElectricityPrice() != null
                ? contract.getElectricityPrice()
                : (contract.getRoom().getElectricityPrice() != null ? contract.getRoom().getElectricityPrice() : 3500.0);
        Double wPrice = contract.getWaterPrice() != null
                ? contract.getWaterPrice()
                : (contract.getRoom().getWaterPrice() != null ? contract.getRoom().getWaterPrice() : 25000.0);

        Double electricityFee = request.getElectricityIndex() != null ? request.getElectricityIndex() * ePrice : 0.0;
        Double waterFee = request.getWaterIndex() != null ? request.getWaterIndex() * wPrice : 0.0;

        int headcount = 1 + (contract.getRoommates() != null ? contract.getRoommates().size() : 0);
        Double internetFee = request.getInternetFee() != null ? request.getInternetFee()
                : (contract.getRoom().getInternetPrice() != null ? contract.getRoom().getInternetPrice() : 0.0);
        Double serviceFee = request.getServiceFee() != null ? request.getServiceFee()
                : (contract.getRoom().getCleaningFee() != null ? contract.getRoom().getCleaningFee() * headcount : 0.0);
        Double depositFee = request.getDepositFee() != null ? request.getDepositFee() : 0.0;
        Double additionalFee = request.getAdditionalFee() != null ? request.getAdditionalFee() : 0.0;

        Double totalAmount = roomFee + electricityFee + waterFee + internetFee + serviceFee + depositFee + additionalFee;

        invoice.setMonth(request.getMonth());
        invoice.setYear(request.getYear());
        invoice.setElectricityIndex(request.getElectricityIndex());
        invoice.setWaterIndex(request.getWaterIndex());
        invoice.setElectricityFee(electricityFee);
        invoice.setWaterFee(waterFee);
        invoice.setInternetFee(internetFee);
        invoice.setServiceFee(serviceFee);
        invoice.setDepositFee(depositFee);
        invoice.setAdditionalFee(additionalFee);
        invoice.setRoomFee(roomFee);
        invoice.setTotalAmount(totalAmount);
    }

    @Override
    @Transactional
    public void deleteInvoice(Long landlordId, Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        if (!invoice.getContract().getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        }

        if (invoice.getStatus() == InvoiceStatus.PAID || invoice.getStatus() == InvoiceStatus.PENDING_CONFIRM) {
            throw new CustomException("Không thể xóa hóa đơn đã thanh toán hoặc đang chờ xác nhận thanh toán", 400);
        }

        invoiceRepository.delete(invoice);
    }

    @Override
    @Transactional
    public void markAsPaid(Long landlordId, Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new CustomException("Không tìm thấy hóa đơn", 404));

        if (!invoice.getContract().getLandlord().getId().equals(landlordId)) {
            throw new CustomException("Bạn không có quyền thao tác trên hóa đơn này", 403);
        }

        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw new CustomException("Hóa đơn này đã được thanh toán", 400);
        }

        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(LocalDateTime.now());
        invoiceRepository.save(invoice);

        User tenant = invoice.getContract().getTenant();
        String roomName = invoice.getContract().getRoom().getRoomName();

        notificationService.sendNotification(
                tenant,
                "Chủ trọ xác nhận đã nhận tiền",
                "Chủ trọ đã xác nhận thanh toán hóa đơn phòng " + roomName + " (Tháng " + invoice.getMonth() + "/" + invoice.getYear() + "). Cảm ơn bạn!",
                "/tenant/invoices"
        );
    }

    @Override
    @Transactional(readOnly = true)
    public Object getRevenueStats(Long landlordId, Integer year) {
        int targetYear = (year != null) ? year : LocalDate.now().getYear();
        java.util.List<Invoice> invoices = invoiceRepository.findByContractLandlordIdAndYear(landlordId, targetYear);

        java.util.List<java.util.Map<String, Object>> monthlyStats = new java.util.ArrayList<>();
        double totalPaidYear = 0.0;
        double totalPendingYear = 0.0;
        double totalOverdueYear = 0.0;

        for (int m = 1; m <= 12; m++) {
            int currentMonth = m;
            double paid = 0.0;
            double unpaid = 0.0;
            double overdue = 0.0;

            for (Invoice inv : invoices) {
                if (inv.getMonth() != null && inv.getMonth() == currentMonth) {
                    double amt = inv.getTotalAmount() != null ? inv.getTotalAmount() : 0.0;
                    if (inv.getStatus() == InvoiceStatus.PAID) {
                        paid += amt;
                    } else if (inv.getStatus() == InvoiceStatus.OVERDUE) {
                        overdue += amt;
                    } else {
                        unpaid += amt;
                    }
                }
            }

            totalPaidYear += paid;
            totalPendingYear += unpaid;
            totalOverdueYear += overdue;

            java.util.Map<String, Object> monthData = new java.util.HashMap<>();
            monthData.put("month", "Tháng " + currentMonth);
            monthData.put("monthNumber", currentMonth);
            monthData.put("paid", paid);
            monthData.put("unpaid", unpaid);
            monthData.put("overdue", overdue);
            monthData.put("total", paid + unpaid + overdue);
            monthlyStats.add(monthData);
        }

        java.util.Map<String, Object> response = new java.util.HashMap<>();
        response.put("year", targetYear);
        response.put("totalPaidYear", totalPaidYear);
        response.put("totalPendingYear", totalPendingYear);
        response.put("totalOverdueYear", totalOverdueYear);
        response.put("totalRevenueYear", totalPaidYear + totalPendingYear + totalOverdueYear);
        response.put("monthlyBreakdown", monthlyStats);

        return response;
    }

    private InvoiceResponse mapToResponse(Invoice invoice) {
        User landlord = invoice.getContract().getLandlord();

        return InvoiceResponse.builder()
                .id(invoice.getId())
                .contractId(invoice.getContract().getId())
                .roomId(invoice.getContract().getRoom().getId())
                .roomName(invoice.getContract().getRoom().getRoomName())
                .roomAddress(invoice.getContract().getRoom().getAddress())
                .roomNumber(invoice.getContract().getRoomNumber())
                .tenantId(invoice.getContract().getTenant().getId())
                .tenantName(invoice.getContract().getTenant().getFullName())
                .month(invoice.getMonth())
                .year(invoice.getYear())
                .electricityIndex(invoice.getElectricityIndex())
                .waterIndex(invoice.getWaterIndex())
                .electricityFee(invoice.getElectricityFee())
                .waterFee(invoice.getWaterFee())
                .internetFee(invoice.getInternetFee())
                .serviceFee(invoice.getServiceFee())
                .depositFee(invoice.getDepositFee())
                .additionalFee(invoice.getAdditionalFee())
                .roomFee(invoice.getRoomFee())
                .totalAmount(invoice.getTotalAmount())
                .status(invoice.getStatus())
                .dueDate(invoice.getDueDate())
                .billingStartDate(invoice.getBillingStartDate())
                .billingEndDate(invoice.getBillingEndDate())
                .tenantConfirmedAt(invoice.getTenantConfirmedAt())
                .paidAt(invoice.getPaidAt())
                .landlordBankName(landlord.getBankName())
                .landlordBankAccount(landlord.getBankAccountNumber())
                .landlordBankAccountName(landlord.getBankAccountName())
                .createdAt(invoice.getCreatedAt())
                .build();
    }
}

