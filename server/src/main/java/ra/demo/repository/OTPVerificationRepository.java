package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.OTPVerification;
import ra.demo.model.enums.OtpPurpose;

import java.util.Optional;

@Repository
public interface OTPVerificationRepository extends JpaRepository<OTPVerification, Long> {

    Optional<OTPVerification> findByEmail(String email);

    Optional<OTPVerification> findByEmailAndPurpose(String email, OtpPurpose purpose);

    Optional<OTPVerification> findByEmailAndOtpCode(String email, String otpCode);

    void deleteByEmail(String email);

    void deleteByEmailAndPurpose(String email, OtpPurpose purpose);
}

