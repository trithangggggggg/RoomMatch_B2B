package ra.demo.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;
import ra.demo.repository.*;

import java.util.Arrays;
import java.util.List;

@Component
public class DataLoader implements CommandLineRunner {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AmenityRepository amenityRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private RoomRepository roomRepository;

    @org.springframework.beans.factory.annotation.Value("${admin.initial.email:admin@roommatch.vn}")
    private String initialAdminEmail;

    @org.springframework.beans.factory.annotation.Value("${admin.initial.password:admin@123456}")
    private String initialAdminPassword;

    @org.springframework.beans.factory.annotation.Value("${app.seed.sample-data:false}")
    private boolean seedSampleData;

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(DataLoader.class);

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        // Only seed admin if no admin account exists with this email or phone
        boolean adminExists = userRepository.findByEmail(initialAdminEmail).isPresent()
                || userRepository.findByEmail("trithangadmin@gmail.com").isPresent()
                || userRepository.findByPhoneNumber("0123456789").isPresent();

        if (!adminExists) {
            User admin = User.builder()
                    .fullName("Quản Trị Viên Hệ Thống")
                    .email(initialAdminEmail)
                    .phoneNumber("0123456789")
                    .password(passwordEncoder.encode(initialAdminPassword))
                    .role(UserRole.ADMIN)
                    .status(UserStatus.ACTIVE)
                    .build();
            userRepository.save(admin);
            log.info("Default administrator account initialized for email: {}", initialAdminEmail);
        } else {
            log.info("Administrator account already exists in database. Skipping initialization.");
        }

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

        // Only seed sample landlords/tenants/rooms when explicitly enabled (e.g. automated tests)
        if (seedSampleData && roomRepository.count() < 6) {
            seedSampleRooms();
        }
    }

    private void seedSampleRooms() {
        // 1. Create Landlords
        User landlordHn = userRepository.findByEmail("chutro.hanoi@gmail.com").orElseGet(() -> {
            User u = User.builder()
                    .fullName("Nguyễn Văn Hùng")
                    .email("chutro.hanoi@gmail.com")
                    .phoneNumber("0912345678")
                    .password(passwordEncoder.encode("123456"))
                    .role(UserRole.LANDLORD)
                    .status(UserStatus.ACTIVE)
                    .ekycStatus(EkycStatus.VERIFIED)
                    .avatar("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80")
                    .bankName("Vietcombank")
                    .bankAccountNumber("1029384756")
                    .bankAccountName("NGUYEN VAN HUNG")
                    .build();
            return userRepository.save(u);
        });

        User landlordSg = userRepository.findByEmail("chutro.saigon@gmail.com").orElseGet(() -> {
            User u = User.builder()
                    .fullName("Trần Thị Mai")
                    .email("chutro.saigon@gmail.com")
                    .phoneNumber("0987654321")
                    .password(passwordEncoder.encode("123456"))
                    .role(UserRole.LANDLORD)
                    .status(UserStatus.ACTIVE)
                    .ekycStatus(EkycStatus.VERIFIED)
                    .avatar("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80")
                    .bankName("MBBank")
                    .bankAccountNumber("9988776655")
                    .bankAccountName("TRAN THI MAI")
                    .build();
            return userRepository.save(u);
        });

        // 2. Create Tenants
        userRepository.findByEmail("sinhvien.an@gmail.com").orElseGet(() -> {
            User u = User.builder()
                    .fullName("Lê Hoàng An")
                    .email("sinhvien.an@gmail.com")
                    .phoneNumber("0901122334")
                    .password(passwordEncoder.encode("123456"))
                    .role(UserRole.TENANT)
                    .status(UserStatus.ACTIVE)
                    .avatar("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80")
                    .build();
            return userRepository.save(u);
        });

        userRepository.findByEmail("sinhvien.binh@gmail.com").orElseGet(() -> {
            User u = User.builder()
                    .fullName("Phạm Thúy Bình")
                    .email("sinhvien.binh@gmail.com")
                    .phoneNumber("0909988776")
                    .password(passwordEncoder.encode("123456"))
                    .role(UserRole.TENANT)
                    .status(UserStatus.ACTIVE)
                    .avatar("https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80")
                    .build();
            return userRepository.save(u);
        });

        var allAmenities = amenityRepository.findAll();
        var amenitySet = new java.util.HashSet<>(allAmenities);

        // 3. Create Sample Rooms
        Room r1 = Room.builder()
                .landlord(landlordHn)
                .roomName("Căn hộ Studio cao cấp full nội thất Cầu Giấy")
                .address("Số 25 ngõ 180 Hoàng Quốc Việt, Cầu Giấy, Hà Nội")
                .area(35.0)
                .price(4500000.0)
                .depositAmount(4500000.0)
                .roomType(RoomType.STUDIO)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(2)
                .floorNumber(3)
                .roomNumber("P302")
                .electricityPrice(3800.0)
                .waterPrice(100000.0)
                .internetPrice(100000.0)
                .cleaningFee(50000.0)
                .parkingFee(100000.0)
                .latitude(21.0456)
                .longitude(105.7925)
                .description("Phòng Studio đẹp lung linh, đầy đủ giường nệm cao cấp, sofa, tủ lạnh, bếp từ, điều hòa Inverter tiết kiệm điện. Giờ giấc tự do, cửa khóa vân tay, an ninh đảm bảo 24/7.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r1, List.of(
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
                "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80"
        ));

        Room r2 = Room.builder()
                .landlord(landlordHn)
                .roomName("Phòng trọ khép kín gần ĐH Quốc Gia & Sư Phạm")
                .address("Ngõ 336 Xuân Thủy, Cầu Giấy, Hà Nội")
                .area(25.0)
                .price(3200000.0)
                .depositAmount(3200000.0)
                .roomType(RoomType.SINGLE)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(2)
                .floorNumber(2)
                .roomNumber("P201")
                .electricityPrice(3500.0)
                .waterPrice(80000.0)
                .internetPrice(80000.0)
                .cleaningFee(30000.0)
                .parkingFee(0.0)
                .latitude(21.0375)
                .longitude(105.7820)
                .description("Phòng trọ sinh viên tiện nghi, gần bến xe buýt, các trường đại học lớn. Có ban công thoáng mát đón gió, nhà tắm khép kín có nóng lạnh.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r2, List.of(
                "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80"
        ));

        Room r3 = Room.builder()
                .landlord(landlordHn)
                .roomName("Chung cư mini 1N1K ban công thoáng mát Đống Đa")
                .address("Số 12 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội")
                .area(42.0)
                .price(5800000.0)
                .depositAmount(5800000.0)
                .roomType(RoomType.APARTMENT)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(3)
                .floorNumber(4)
                .roomNumber("401")
                .electricityPrice(4000.0)
                .waterPrice(100000.0)
                .internetPrice(100000.0)
                .cleaningFee(50000.0)
                .parkingFee(120000.0)
                .latitude(21.0238)
                .longitude(105.8016)
                .description("Căn hộ 1 phòng ngủ 1 phòng khách riêng biệt, nội thất gỗ sang trọng, ban công view hồ Chùa Láng cực chill, thang máy thẻ từ.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r3, List.of(
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80",
                "https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80"
        ));

        Room r4 = Room.builder()
                .landlord(landlordSg)
                .roomName("Phòng trọ cao cấp có gác lửng Quận 1")
                .address("Số 88 Cô Bắc, Phường Cô Giang, Quận 1, TP. Hồ Chí Minh")
                .area(28.0)
                .price(4200000.0)
                .depositAmount(4200000.0)
                .roomType(RoomType.DOUBLE)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(2)
                .floorNumber(2)
                .roomNumber("P102")
                .electricityPrice(4000.0)
                .waterPrice(100000.0)
                .internetPrice(100000.0)
                .cleaningFee(40000.0)
                .parkingFee(150000.0)
                .latitude(10.7601)
                .longitude(106.6934)
                .description("Phòng có gác lửng cao ráo đứng thẳng người, vị trí trung tâm Quận 1 di chuyển thuận tiện, bảo vệ trực 24/7, máy giặt dùng chung trên sân phơi.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r4, List.of(
                "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80"
        ));

        Room r5 = Room.builder()
                .landlord(landlordSg)
                .roomName("Studio view Landmark 81 Bình Thạnh đầy đủ tiện nghi")
                .address("Số 154 Điện Biên Phủ, Phường 25, Bình Thạnh, TP. Hồ Chí Minh")
                .area(32.0)
                .price(5200000.0)
                .depositAmount(5200000.0)
                .roomType(RoomType.STUDIO)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(2)
                .floorNumber(6)
                .roomNumber("P603")
                .electricityPrice(3800.0)
                .waterPrice(100000.0)
                .internetPrice(100000.0)
                .cleaningFee(60000.0)
                .parkingFee(120000.0)
                .latitude(10.7997)
                .longitude(106.7168)
                .description("Căn hộ studio cửa sổ kính chạm trần nhìn trực diện tòa Landmark 81, nội thất cao cấp phong cách Bắc Âu Scandinavian, bếp riêng thoáng mùi.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r5, List.of(
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=800&q=80",
                "https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=800&q=80"
        ));

        Room r6 = Room.builder()
                .landlord(landlordSg)
                .roomName("Phòng trọ sinh viên giá rẻ gần Làng Đại Học Thủ Đức")
                .address("Đường số 6, Phường Linh Trung, Thành phố Thủ Đức, TP. Hồ Chí Minh")
                .area(22.0)
                .price(2300000.0)
                .depositAmount(2300000.0)
                .roomType(RoomType.SINGLE)
                .status(RoomStatus.DISPLAYING)
                .maxCapacity(2)
                .floorNumber(1)
                .roomNumber("P05")
                .electricityPrice(3500.0)
                .waterPrice(70000.0)
                .internetPrice(50000.0)
                .cleaningFee(20000.0)
                .parkingFee(0.0)
                .latitude(10.8688)
                .longitude(106.7782)
                .description("Khu trọ an ninh, yên tĩnh, sạch sẽ, phù hợp cho các bạn sinh viên học tập. Có camera an ninh 24/24, cổng khóa từ, cách cổng ĐH Quốc Gia 500m.")
                .amenities(amenitySet)
                .build();
        addRoomImages(r6, List.of(
                "https://images.unsplash.com/photo-1540518614846-7ede433c4ef7?auto=format&fit=crop&w=800&q=80"
        ));

        roomRepository.saveAll(List.of(r1, r2, r3, r4, r5, r6));
        log.info("Initialized 6 realistic sample dev rooms with photos & amenities successfully.");
    }

    private void addRoomImages(Room room, List<String> urls) {
        boolean first = true;
        for (String url : urls) {
            RoomImage img = RoomImage.builder()
                    .room(room)
                    .imageUrl(url)
                    .isCover(first)
                    .build();
            room.getImages().add(img);
            first = false;
        }
    }
}
