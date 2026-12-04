package ra.demo.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;

import java.util.Arrays;

@Component
public class DataLoader implements CommandLineRunner {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AmenityRepository amenityRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Value("${ADMIN_PASSWORD}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        // Only seed data if database has no admin
        User admin = userRepository.findByEmail("trithangadmin@gmail.com").orElse(null);
        if (admin == null) {
            admin = User.builder()
                    .fullName("Quản Trị Viên Hệ Thống")
                    .email("trithangadmin@gmail.com")
                    .phoneNumber("0123456789")
                    .password(passwordEncoder.encode(adminPassword))
                    .role(UserRole.ADMIN)
                    .status(UserStatus.ACTIVE)
                    .build();
        } else {
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setRole(UserRole.ADMIN);
            admin.setStatus(UserStatus.ACTIVE);
        }
        userRepository.save(admin);

        // Seed Amenities if empty
        if (amenityRepository.count() == 0) {
            Amenity wifi = Amenity.builder().amenityName("Wifi miễn phí").amenityIcon("Wifi").build();
            Amenity ac = Amenity.builder().amenityName("Điều hòa").amenityIcon("Wind").build();
            Amenity heater = Amenity.builder().amenityName("Bình nóng lạnh").amenityIcon("Thermometer").build();
            Amenity wm = Amenity.builder().amenityName("Máy giặt").amenityIcon("Tv").build();
            Amenity fridge = Amenity.builder().amenityName("Tủ lạnh").amenityIcon("Layers").build();
            Amenity parking = Amenity.builder().amenityName("Chỗ để xe").amenityIcon("Car").build();
            Amenity security = Amenity.builder().amenityName("Bảo vệ 24/7").amenityIcon("Shield").build();
            Amenity balcony = Amenity.builder().amenityName("Ban công thoáng mát").amenityIcon("Layout").build();
            Amenity elevator = Amenity.builder().amenityName("Thang máy").amenityIcon("ArrowUpDown").build();
            Amenity dryingYard = Amenity.builder().amenityName("Sân phơi").amenityIcon("Sun").build();
            Amenity fingerprintLock = Amenity.builder().amenityName("Cửa vân tay").amenityIcon("Fingerprint").build();
            Amenity securityCamera = Amenity.builder().amenityName("Camera an ninh").amenityIcon("Camera").build();
            Amenity fireExtinguisher = Amenity.builder().amenityName("Bình cứu hỏa / PCCC").amenityIcon("Flame").build();

            amenityRepository.saveAll(Arrays.asList(wifi, ac, heater, wm, fridge, parking, security, balcony, elevator, dryingYard, fingerprintLock, securityCamera, fireExtinguisher));
        }
    }
}
