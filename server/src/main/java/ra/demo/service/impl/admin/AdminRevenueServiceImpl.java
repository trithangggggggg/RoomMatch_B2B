package ra.demo.service.impl.admin;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.Contract;
import ra.demo.model.entity.RentalRequest;
import ra.demo.model.enums.ContractStatus;
import ra.demo.model.enums.RequestStatus;
import ra.demo.repository.ContractRepository;
import ra.demo.repository.RentalRequestRepository;
import ra.demo.service.admin.AdminRevenueService;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AdminRevenueServiceImpl implements AdminRevenueService {

    @Autowired
    private RentalRequestRepository rentalRequestRepository;

    @Autowired
    private ContractRepository contractRepository;

    @Value("${admin.viewing-deposit:50000}")
    private double viewingDeposit;

    @Autowired private ra.demo.repository.InvoiceRepository invoices;
    @Autowired private ra.demo.service.common.InvoiceMapper mapper;
    @Autowired private ra.demo.service.common.IdentityService identities;
    @Value("${app.platform.commission-rate:0.06}") private double comparisonRate;

    private double amount(RentalRequest req) {
        return req.getDepositAmount() == null ? viewingDeposit : req.getDepositAmount();
    }

    @Override
    @Transactional(readOnly=true)
    public Map<String,Object> getWalletSummary() {
        return settlement(null);
    }

    private Map<String,Object> settlement(Integer year) {
        var result = new HashMap<String,Object>();
        var first = invoices.findByPaymentRecipientOrderByIdDesc("PLATFORM").stream()
                .filter(i -> Boolean.TRUE.equals(i.getIsFirstInvoice()))
                .filter(i -> year == null || (i.getPaidAt() != null ? i.getPaidAt() : i.getCreatedAt()).getYear() == year)
                .toList();
        double realized=0, pending=0, due=0, sent=0, pendingRefund=0, refunded=0, cashback=0, pendingCashback=0;
        for (var invoice : first) {
            if (invoice.getStatus() == ra.demo.model.enums.InvoiceStatus.PAID) {
                realized += invoice.getNetPlatformRevenue();
                cashback += invoice.effectiveCashback();
                if (Boolean.TRUE.equals(invoice.getCancelledBeforeStart()) && invoice.getPayoutStatus().held())
                    pendingRefund += invoice.grossAmount();
                if (invoice.getRefundAmount() != null) refunded += invoice.getRefundAmount();
                if (invoice.getPayoutStatus().held()) due += invoice.getLandlordPayoutAmount();
                if (invoice.getPayoutStatus().paidToLandlord()) sent += invoice.getLandlordPayoutAmount();
            } else if (invoice.getStatus() != ra.demo.model.enums.InvoiceStatus.CANCELLED) {
                pending += invoice.getNetPlatformRevenue();
                pendingCashback += invoice.effectiveCashback();
            }
        }
        result.put("realizedCommissionRevenue", realized);
        result.put("tenantCashbackAmount", cashback);
        result.put("pendingTenantCashbackAmount", pendingCashback);
        result.put("grossCommissionAmount", realized + cashback);
        result.put("netPlatformRevenue", realized);
        result.put("pendingCommissionRevenue", pending);
        result.put("pendingLandlordPayoutAmount", due);
        result.put("disbursedLandlordPayoutAmount", sent);
        result.put("pendingFirstInvoiceRefund", pendingRefund);
        result.put("refundedFirstInvoiceAmount", refunded);
        result.put("commissionRate", comparisonRate);
        for (int percent : List.of(5,6,7)) result.put("estimate"+percent,
                first.stream().filter(i -> i.getStatus() != ra.demo.model.enums.InvoiceStatus.CANCELLED
                        && !Boolean.TRUE.equals(i.getCancelledBeforeStart())
                        && i.getPayoutStatus() != ra.demo.model.enums.PayoutStatus.REFUNDED)
                        .mapToLong(i -> Math.round(i.getRoomFee()*percent/100)).sum());
        if (year == null) {
            var blocked = identities.blockedRecipients(first.stream().map(i -> i.getContract().getLandlord()).toList());
            result.put("firstInvoices", first.stream().map(i -> {
                var response = mapper.map(i);
                if (blocked.contains(i.getContract().getLandlord().getId())) response.blockRecipient();
                return response;
            }).toList());
            result.put("holdingDepositAmount", rentalRequestRepository.sumDeposit(RequestStatus.DEPOSIT_CONFIRMED, viewingDeposit));
            result.put("pendingDepositAmount", rentalRequestRepository.sumDeposit(RequestStatus.DEPOSIT_SUBMITTED, viewingDeposit));
            result.put("refundedDepositAmount", rentalRequestRepository.sumDeposit(RequestStatus.REFUNDED, viewingDeposit));

            // Thống kê tiền cọc hợp đồng Sàn đang giữ hộ đến khi thanh lý
            var allContracts = contractRepository.findAll();
            double heldContractDeposits = 0, pendingReleaseDeposits = 0, releasedContractDeposits = 0;
            List<Map<String, Object>> heldDepositRows = new ArrayList<>();
            for (var c : allContracts) {
                var cs = c.getDepositCustodyStatus();
                if (cs == null || cs == ra.demo.model.enums.DepositCustodyStatus.NOT_HELD) continue;
                double held = c.getHeldDepositAmount() == null ? 0.0 : c.getHeldDepositAmount();
                if (cs.isHeld()) heldContractDeposits += held;
                if (cs == ra.demo.model.enums.DepositCustodyStatus.READY_TO_RELEASE
                        || cs == ra.demo.model.enums.DepositCustodyStatus.DISPUTED) {
                    pendingReleaseDeposits += held;
                }
                if (cs == ra.demo.model.enums.DepositCustodyStatus.RELEASED) {
                    releasedContractDeposits += held;
                }
                var row = new LinkedHashMap<String, Object>();
                row.put("contractId", c.getId());
                row.put("roomName", c.getRoom() != null ? c.getRoom().getRoomName() : "—");
                row.put("tenantName", c.getTenant() != null ? c.getTenant().getFullName() : "—");
                row.put("tenantPhone", c.getTenant() != null ? c.getTenant().getPhoneNumber() : "");
                row.put("tenantBankName", c.getTenant() != null ? c.getTenant().getBankName() : null);
                row.put("tenantBankAccount", c.getTenant() != null ? c.getTenant().getBankAccountNumber() : null);
                row.put("tenantBankAccountName", c.getTenant() != null ? c.getTenant().getBankAccountName() : null);
                row.put("landlordName", c.getLandlord() != null ? c.getLandlord().getFullName() : "—");
                row.put("landlordBankName", c.getLandlord() != null ? c.getLandlord().getBankName() : null);
                row.put("landlordBankAccount", c.getLandlord() != null ? c.getLandlord().getBankAccountNumber() : null);
                row.put("landlordBankAccountName", c.getLandlord() != null ? c.getLandlord().getBankAccountName() : null);
                row.put("heldDepositAmount", held);
                row.put("depositCustodyStatus", cs.name());
                row.put("settlementDeductionAmount", c.getSettlementDeductionAmount() == null ? 0.0 : c.getSettlementDeductionAmount());
                row.put("settlementRefundAmount", c.getSettlementRefundAmount() == null ? 0.0 : c.getSettlementRefundAmount());
                row.put("settlementReason", c.getSettlementReason());
                row.put("settlementTenantNote", c.getSettlementTenantNote());
                row.put("startDate", c.getStartDate());
                row.put("endDate", c.getEndDate());
                row.put("contractStatus", c.getStatus() != null ? c.getStatus().name() : "");
                heldDepositRows.add(row);
            }
            heldDepositRows.sort((a, b) -> Long.compare((Long) b.get("contractId"), (Long) a.get("contractId")));
            result.put("holdingContractDepositAmount", heldContractDeposits);
            result.put("pendingDepositReleaseAmount", pendingReleaseDeposits);
            result.put("releasedContractDepositAmount", releasedContractDeposits);
            result.put("heldDeposits", heldDepositRows);
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getRevenueAnalytics(Integer year) {
        int targetYear = (year != null) ? year : LocalDate.now().getYear();

        // Lấy tất cả yêu cầu đặt cọc và hóa đơn kỳ đầu thu qua Sàn
        List<RentalRequest> allRequests = rentalRequestRepository.findAll();
        var platformInvoices = invoices.findByPaymentRecipientOrderByIdDesc("PLATFORM").stream()
                .filter(i -> Boolean.TRUE.equals(i.getIsFirstInvoice()))
                .toList();

        double confirmedSum=0, pendingSum=0, holdingSum=0;
        long confirmedCount = 0;
        long pendingCount = 0;

        List<Map<String, Object>> monthlyBreakdown = new ArrayList<>();

        for (int m = 1; m <= 12; m++) {
            int currentMonth = m;
            double confirmed=0, submitted=0, commission=0, disbursed=0, cashback=0;
            long monthConfirmed = 0;
            long monthPending = 0;

            for (RentalRequest req : allRequests) {
                if (req.getCreatedAt() != null && req.getCreatedAt().getYear() == targetYear && req.getCreatedAt().getMonthValue() == currentMonth) {
                    if (req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED) {
                        monthConfirmed++; confirmed += amount(req); holdingSum += amount(req);
                    } else if (req.getStatus() == RequestStatus.DISBURSED) {
                        monthConfirmed++; confirmed += amount(req);
                    } else if (req.getStatus() == RequestStatus.DEPOSIT_SUBMITTED) {
                        monthPending++; submitted += amount(req);
                    }
                }
            }

            for (var inv : platformInvoices) {
                var ts = inv.getPaidAt() != null ? inv.getPaidAt() : inv.getCreatedAt();
                if (ts != null && ts.getYear() == targetYear && ts.getMonthValue() == currentMonth
                        && inv.getStatus() == ra.demo.model.enums.InvoiceStatus.PAID) {
                    commission += inv.getNetPlatformRevenue();
                    cashback += inv.effectiveCashback();
                    if (inv.getPayoutStatus().paidToLandlord()) {
                        disbursed += inv.getLandlordPayoutAmount() != null ? inv.getLandlordPayoutAmount() : 0.0;
                    }
                }
            }

            confirmedSum += confirmed; pendingSum += submitted;
            confirmedCount += monthConfirmed;
            pendingCount += monthPending;

            Map<String, Object> mData = new HashMap<>();
            mData.put("month", "Tháng " + currentMonth);
            mData.put("monthNumber", currentMonth);
            mData.put("confirmedCount", monthConfirmed);
            mData.put("confirmedAmount", confirmed);
            mData.put("pendingCount", monthPending);
            mData.put("pendingAmount", submitted);
            mData.put("commissionAmount", commission);
            mData.put("netPlatformRevenue", commission);
            mData.put("tenantCashbackAmount", cashback);
            mData.put("grossCommissionAmount", commission + cashback);
            mData.put("disbursedAmount", disbursed);
            mData.put("totalAmount", confirmed + submitted + commission);
            monthlyBreakdown.add(mData);
        }

        // Tính GMV (Gross Merchandise Value) từ các hợp đồng đang ACTIVE theo đúng thời hạn hợp đồng
        List<Contract> activeContracts = contractRepository.findByStatus(ContractStatus.ACTIVE);
        double totalMonthlyRent = activeContracts.stream().mapToDouble(c -> c.getMonthlyRent() != null ? c.getMonthlyRent() : 0.0).sum();
        double gmv = activeContracts.stream().mapToDouble(c -> {
            double rent = c.getMonthlyRent() != null ? c.getMonthlyRent() : 0.0;
            double dep = c.getDepositAmount() != null ? c.getDepositAmount() : 0.0;
            long months = 12;
            if (c.getStartDate() != null && c.getEndDate() != null && c.getEndDate().isAfter(c.getStartDate())) {
                months = Math.max(1, java.time.temporal.ChronoUnit.MONTHS.between(c.getStartDate(), c.getEndDate()));
                if (java.time.temporal.ChronoUnit.DAYS.between(c.getStartDate().plusMonths(months), c.getEndDate()) >= 15) months++;
            }
            return dep + (rent * months);
        }).sum();

        Map<String, Object> result = new HashMap<>();
        result.putAll(settlement(targetYear));
        result.put("holdingDepositAmount", holdingSum);
        result.put("pendingDepositAmount", pendingSum);
        result.put("refundedDepositAmount", allRequests.stream()
                .filter(r -> r.getStatus() == RequestStatus.REFUNDED && r.getCreatedAt() != null && r.getCreatedAt().getYear() == targetYear)
                .mapToDouble(this::amount).sum());
        result.put("year", targetYear);
        result.put("viewingDeposit", viewingDeposit);
        result.put("confirmedCount", confirmedCount);
        result.put("confirmedAmount", confirmedSum);
        result.put("pendingCount", pendingCount);
        result.put("pendingAmount", pendingSum);
        result.put("totalViewingDepositVolume", confirmedSum + pendingSum);
        result.put("activeContractsCount", activeContracts.size());
        result.put("totalMonthlyRentVolume", totalMonthlyRent);
        result.put("gmv", gmv);
        result.put("monthlyBreakdown", monthlyBreakdown);

        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportRevenueToExcel(Integer year) throws Exception {
        int targetYear = (year != null) ? year : LocalDate.now().getYear();
        List<RentalRequest> requests = rentalRequestRepository.findAll();

        // Lọc các request có cọc thuộc năm targetYear
        List<RentalRequest> filtered = new ArrayList<>();
        for (RentalRequest req : requests) {
            if (req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED || req.getStatus() == RequestStatus.DEPOSIT_SUBMITTED) {
                if (req.getCreatedAt() != null && req.getCreatedAt().getYear() == targetYear) {
                    filtered.add(req);
                }
            }
        }

        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XSSFSheet sheet = workbook.createSheet("Bao_Cao_Vi_Coc_" + targetYear);

            // Styling
            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);

            String[] headers = {
                    "STT", "Mã Yêu Cầu", "Khách Thuê", "SĐT Khách",
                    "Chủ Trọ", "SĐT Chủ Trọ", "Phòng Trọ",
                    "Số Tiền Cọc (VNĐ)", "Trạng Thái", "Ngày Tạo"
            };

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
            int rowIdx = 1;

            for (RentalRequest req : filtered) {
                Row row = sheet.createRow(rowIdx);
                row.createCell(0).setCellValue(rowIdx);
                row.createCell(1).setCellValue("REQ-" + req.getId());
                row.createCell(2).setCellValue(req.getTenant() != null ? req.getTenant().getFullName() : "N/A");
                row.createCell(3).setCellValue(req.getTenant() != null ? req.getTenant().getPhoneNumber() : "N/A");
                row.createCell(4).setCellValue(req.getRoom() != null && req.getRoom().getLandlord() != null ? req.getRoom().getLandlord().getFullName() : "N/A");
                row.createCell(5).setCellValue(req.getRoom() != null && req.getRoom().getLandlord() != null ? req.getRoom().getLandlord().getPhoneNumber() : "N/A");
                row.createCell(6).setCellValue(req.getRoom() != null ? req.getRoom().getRoomName() : "N/A");
                row.createCell(7).setCellValue(amount(req));
                row.createCell(8).setCellValue(req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED ? "Đã duyệt cọc" : "Chờ duyệt cọc");
                row.createCell(9).setCellValue(req.getCreatedAt() != null ? req.getCreatedAt().format(formatter) : "N/A");

                rowIdx++;
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            workbook.write(out);
            return out.toByteArray();
        }
    }
}
