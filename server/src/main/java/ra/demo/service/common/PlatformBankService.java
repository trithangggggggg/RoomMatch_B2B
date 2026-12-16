package ra.demo.service.common;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import ra.demo.model.entity.CompanyContact;
import ra.demo.repository.CompanyContactRepository;

@Component
@RequiredArgsConstructor
public class PlatformBankService {

    private final CompanyContactRepository companyContactRepository;

    @Value("${admin.bank-name:Vietcombank}")
    private String defaultBankName;

    @Value("${admin.bank-id:vcb}")
    private String defaultBankId;

    @Value("${admin.bank-account-number:}")
    private String defaultAccountNumber;

    @Value("${admin.bank-account-name:}")
    private String defaultAccountName;

    public record BankInfo(String bankName, String bankId, String accountNumber, String accountName) {}

    public BankInfo getBankInfo() {
        return companyContactRepository.findById(CompanyContact.COMPANY_ID)
                .filter(c -> StringUtils.hasText(c.getBankAccountNumber()))
                .map(c -> new BankInfo(
                        StringUtils.hasText(c.getBankName()) ? c.getBankName().trim() : defaultBankName,
                        StringUtils.hasText(c.getBankId()) ? c.getBankId().trim().toLowerCase() : defaultBankId,
                        c.getBankAccountNumber().trim(),
                        StringUtils.hasText(c.getBankAccountName()) ? c.getBankAccountName().trim() : defaultAccountName
                ))
                .orElseGet(() -> new BankInfo(defaultBankName, defaultBankId, defaultAccountNumber, defaultAccountName));
    }
}
