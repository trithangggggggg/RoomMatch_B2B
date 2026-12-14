package ra.demo.service.admin;

import java.util.Map;

public interface AdminRevenueService {
    Map<String,Object> getWalletSummary();
    Map<String, Object> getRevenueAnalytics(Integer year);
    byte[] exportRevenueToExcel(Integer year) throws Exception;
}
