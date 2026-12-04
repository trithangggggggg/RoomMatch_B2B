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

    @Value("${admin.viewing-deposit:500000}")
    private double viewingDeposit;

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getRevenueAnalytics(Integer year) {
        int targetYear = (year != null) ? year : LocalDate.now().getYear();

        // Lấy tất cả yêu cầu đặt cọc
        List<RentalRequest> allRequests = rentalRequestRepository.findAll();

        long confirmedCount = 0;
        long pendingCount = 0;

        List<Map<String, Object>> monthlyBreakdown = new ArrayList<>();

        for (int m = 1; m <= 12; m++) {
            int currentMonth = m;
            long monthConfirmed = 0;
            long monthPending = 0;

            for (RentalRequest req : allRequests) {
                if (req.getCreatedAt() != null && req.getCreatedAt().getYear() == targetYear && req.getCreatedAt().getMonthValue() == currentMonth) {
                    if (req.getStatus() == RequestStatus.DEPOSIT_CONFIRMED) {
                        monthConfirmed++;
                    } else if (req.getStatus() == RequestStatus.DEPOSIT_SUBMITTED) {
                        monthPending++;
                    }
                }
            }

            confirmedCount += monthConfirmed;
            pendingCount += monthPending;

            Map<String, Object> mData = new HashMap<>();
            mData.put("month", "Tháng " + currentMonth);
            mData.put("monthNumber", currentMonth);
            mData.put("confirmedCount", monthConfirmed);
            mData.put("confirmedAmount", monthConfirmed * viewingDeposit);
            mData.put("pendingCount", monthPending);
            mData.put("pendingAmount", monthPending * viewingDeposit);
            mData.put("totalAmount", (monthConfirmed + monthPending) * viewingDeposit);
            monthlyBreakdown.add(mData);
        }

        // Tính GMV (Gross Merchandise Value) từ các hợp đồng đang ACTIVE
        List<Contract> activeContracts = contractRepository.findByStatus(ContractStatus.ACTIVE);
        double totalContractDeposit = activeContracts.stream().mapToDouble(c -> c.getDepositAmount() != null ? c.getDepositAmount() : 0.0).sum();
        double totalMonthlyRent = activeContracts.stream().mapToDouble(c -> c.getMonthlyRent() != null ? c.getMonthlyRent() : 0.0).sum();
        double gmv = totalContractDeposit + (totalMonthlyRent * 12);

        Map<String, Object> result = new HashMap<>();
        result.put("year", targetYear);
        result.put("viewingDeposit", viewingDeposit);
        result.put("confirmedCount", confirmedCount);
        result.put("confirmedAmount", confirmedCount * viewingDeposit);
        result.put("pendingCount", pendingCount);
        result.put("pendingAmount", pendingCount * viewingDeposit);
        result.put("totalViewingDepositVolume", (confirmedCount + pendingCount) * viewingDeposit);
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
                row.createCell(7).setCellValue(viewingDeposit);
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
