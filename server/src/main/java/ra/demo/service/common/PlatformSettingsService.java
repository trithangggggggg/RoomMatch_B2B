package ra.demo.service.common;

import java.math.BigDecimal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.PlatformSettings;
import ra.demo.repository.PlatformSettingsRepository;

@Service
@RequiredArgsConstructor
public class PlatformSettingsService implements CommandLineRunner {
    private final PlatformSettingsRepository repository;
    private final JdbcTemplate jdbc;
    private final AuditLogService audit;

    @Override
    public void run(String... args) {
        jdbc.update("""
                insert into platform_settings (id, version, commercial_fees_enabled, cashback_enabled,
                    cashback_rate_of_commission, cashback_min, cashback_max)
                values (1, 0, false, false, 0.20, 50000, 150000) on conflict do nothing
                """);
    }

    public PlatformSettings current() {
        return repository.findById(PlatformSettings.ID).orElseThrow();
    }

    public record Update(Long version, Boolean commercialFeesEnabled, Boolean cashbackEnabled,
                         BigDecimal cashbackRateOfCommission, BigDecimal cashbackMin, BigDecimal cashbackMax) {}

    @Transactional
    public PlatformSettings update(String actor, Update input) {
        var rate = input.cashbackRateOfCommission();
        if (input.version() == null || input.commercialFeesEnabled() == null || input.cashbackEnabled() == null)
            throw new CustomException("Thiếu phiên bản, biểu phí hoặc trạng thái quà dọn phòng.", 400);
        if (input.cashbackEnabled() && !input.commercialFeesEnabled())
            throw new CustomException("Chỉ bật quà dọn phòng với biểu phí thương mại.", 400);
        if (rate == null || rate.signum() <= 0 || rate.compareTo(BigDecimal.ONE) > 0
                || rate.stripTrailingZeros().scale() > 4)
            throw new CustomException("Tỷ lệ quà phải từ 0,01% đến 100%, tối đa hai chữ số thập phân.", 400);
        if (!validAmount(input.cashbackMin()) || !validAmount(input.cashbackMax())
                || input.cashbackMin().compareTo(input.cashbackMax()) > 0)
            throw new CustomException("Mức sàn và trần phải là số nguyên dương, mức sàn không vượt mức trần.", 400);

        var settings = repository.findLockedById(PlatformSettings.ID).orElseThrow();
        if (input.version() != settings.getVersion())
            throw new CustomException("Cấu hình đã thay đổi. Vui lòng tải lại trước khi lưu.", 409);
        settings.setCommercialFeesEnabled(input.commercialFeesEnabled());
        settings.setCashbackEnabled(input.cashbackEnabled());
        settings.setCashbackRateOfCommission(rate);
        settings.setCashbackMin(input.cashbackMin().longValueExact());
        settings.setCashbackMax(input.cashbackMax().longValueExact());
        repository.flush();
        audit.record(actor, "UPDATE_PLATFORM_SETTINGS", "PlatformSettings", settings.getId(), input.toString());
        return settings;
    }

    private boolean validAmount(BigDecimal amount) {
        return amount != null && amount.signum() > 0 && amount.stripTrailingZeros().scale() <= 0
                && amount.compareTo(BigDecimal.valueOf(9_007_199_254_740_991L)) <= 0;
    }
}
