-- ==============================================================================
-- ROOMMATCH (TRỌ) - SAMPLE SEED DATA FOR LOCAL DEVELOPMENT
-- ==============================================================================
-- Mật khẩu mặc định cho TẤT CẢ tài khoản bên dưới là: 123456
-- BCrypt Hash: $2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.
-- ==============================================================================

USE `roommatch_vippro`;

-- 1. Tiện ích phòng (Amenities)
INSERT IGNORE INTO `amenities` (`id`, `amenity_name`, `amenity_icon`) VALUES
(1, 'Wifi miễn phí', 'Wifi'),
(2, 'Điều hòa', 'Wind'),
(3, 'Bình nóng lạnh', 'Thermometer'),
(4, 'Máy giặt', 'Tv'),
(5, 'Tủ lạnh', 'Layers'),
(6, 'Chỗ để xe', 'Car'),
(7, 'Bảo vệ 24/7', 'Shield'),
(8, 'Ban công thoáng mát', 'Layout'),
(9, 'Thang máy', 'ArrowUpDown'),
(10, 'Sân phơi', 'Sun'),
(11, 'Cửa vân tay', 'Fingerprint'),
(12, 'Camera an ninh', 'Camera'),
(13, 'Bình cứu hỏa / PCCC', 'Flame');

-- 2. Tài khoản mẫu (Users)
-- Admin
INSERT INTO `users` (`id`, `full_name`, `email`, `phone_number`, `password`, `role`, `status`, `ekyc_status`, `provider`, `created_at`, `updated_at`)
VALUES
(1, 'Quản Trị Viên Hệ Thống', 'admin@roommatch.vn', '0123456789', '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.', 'ADMIN', 'ACTIVE', 'VERIFIED', 'LOCAL', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'ACTIVE';

-- Chủ trọ 1 (Hà Nội)
INSERT INTO `users` (`id`, `full_name`, `email`, `phone_number`, `password`, `role`, `status`, `ekyc_status`, `avatar`, `bank_name`, `bank_account_number`, `bank_account_name`, `provider`, `created_at`, `updated_at`)
VALUES
(2, 'Nguyễn Văn Hùng', 'chutro.hanoi@gmail.com', '0912345678', '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.', 'LANDLORD', 'ACTIVE', 'VERIFIED', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80', 'Vietcombank', '1029384756', 'NGUYEN VAN HUNG', 'LOCAL', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'ACTIVE';

-- Chủ trọ 2 (TP.HCM)
INSERT INTO `users` (`id`, `full_name`, `email`, `phone_number`, `password`, `role`, `status`, `ekyc_status`, `avatar`, `bank_name`, `bank_account_number`, `bank_account_name`, `provider`, `created_at`, `updated_at`)
VALUES
(3, 'Trần Thị Mai', 'chutro.saigon@gmail.com', '0987654321', '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.', 'LANDLORD', 'ACTIVE', 'VERIFIED', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80', 'MBBank', '9988776655', 'TRAN THI MAI', 'LOCAL', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'ACTIVE';

-- Khách thuê 1
INSERT INTO `users` (`id`, `full_name`, `email`, `phone_number`, `password`, `role`, `status`, `ekyc_status`, `avatar`, `provider`, `created_at`, `updated_at`)
VALUES
(4, 'Lê Hoàng An', 'sinhvien.an@gmail.com', '0901122334', '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.', 'TENANT', 'ACTIVE', 'UNVERIFIED', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80', 'LOCAL', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'ACTIVE';

-- Khách thuê 2
INSERT INTO `users` (`id`, `full_name`, `email`, `phone_number`, `password`, `role`, `status`, `ekyc_status`, `avatar`, `provider`, `created_at`, `updated_at`)
VALUES
(5, 'Phạm Thúy Bình', 'sinhvien.binh@gmail.com', '0909988776', '$2a$10$EblZqNptyYvcLm/VwDCVAuBjzZOI7khzdyGPBr08PpIi0na624b8.', 'TENANT', 'ACTIVE', 'UNVERIFIED', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80', 'LOCAL', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'ACTIVE';

-- 3. Phòng trọ mẫu (Rooms)
INSERT INTO `rooms` (`id`, `landlord_id`, `room_name`, `address`, `area`, `price`, `deposit_amount`, `room_type`, `status`, `max_capacity`, `floor_number`, `room_number`, `electricity_price`, `water_price`, `internet_price`, `cleaning_fee`, `parking_fee`, `latitude`, `longitude`, `description`, `created_at`, `updated_at`)
VALUES
(1, 2, 'Căn hộ Studio cao cấp full nội thất Cầu Giấy', 'Số 25 ngõ 180 Hoàng Quốc Việt, Cầu Giấy, Hà Nội', 35, 4500000, 4500000, 'STUDIO', 'DISPLAYING', 2, 3, 'P302', 3800, 100000, 100000, 50000, 100000, 21.0456, 105.7925, 'Phòng Studio đẹp lung linh, đầy đủ giường nệm cao cấp, sofa, tủ lạnh, bếp từ, điều hòa Inverter tiết kiệm điện. Giờ giấc tự do, cửa khóa vân tay, an ninh đảm bảo 24/7.', NOW(), NOW()),
(2, 2, 'Phòng trọ khép kín gần ĐH Quốc Gia & Sư Phạm', 'Ngõ 336 Xuân Thủy, Cầu Giấy, Hà Nội', 25, 3200000, 3200000, 'SINGLE', 'DISPLAYING', 2, 2, 'P201', 3500, 80000, 80000, 30000, 0, 21.0375, 105.7820, 'Phòng trọ sinh viên tiện nghi, gần bến xe buýt, các trường đại học lớn. Có ban công thoáng mát đón gió, nhà tắm khép kín có nóng lạnh.', NOW(), NOW()),
(3, 2, 'Chung cư mini 1N1K ban công thoáng mát Đống Đa', 'Số 12 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội', 42, 5800000, 5800000, 'APARTMENT', 'DISPLAYING', 3, 4, '401', 4000, 100000, 100000, 50000, 120000, 21.0238, 105.8016, 'Căn hộ 1 phòng ngủ 1 phòng khách riêng biệt, nội thất gỗ sang trọng, ban công view hồ Chùa Láng cực chill, thang máy thẻ từ.', NOW(), NOW()),
(4, 3, 'Phòng trọ cao cấp có gác lửng Quận 1', 'Số 88 Cô Bắc, Phường Cô Giang, Quận 1, TP. Hồ Chí Minh', 28, 4200000, 4200000, 'DOUBLE', 'DISPLAYING', 2, 2, 'P102', 4000, 100000, 100000, 40000, 150000, 10.7601, 106.6934, 'Phòng có gác lửng cao ráo đứng thẳng người, vị trí trung tâm Quận 1 di chuyển thuận tiện, bảo vệ trực 24/7, máy giặt dùng chung trên sân phơi.', NOW(), NOW()),
(5, 3, 'Studio view Landmark 81 Bình Thạnh đầy đủ tiện nghi', 'Số 154 Điện Biên Phủ, Phường 25, Bình Thạnh, TP. Hồ Chí Minh', 32, 5200000, 5200000, 'STUDIO', 'DISPLAYING', 2, 6, 'P603', 3800, 100000, 100000, 60000, 120000, 10.7997, 106.7168, 'Căn hộ studio cửa sổ kính chạm trần nhìn trực diện tòa Landmark 81, nội thất cao cấp phong cách Bắc Âu Scandinavian, bếp riêng thoáng mùi.', NOW(), NOW()),
(6, 3, 'Phòng trọ sinh viên giá rẻ gần Làng Đại Học Thủ Đức', 'Đường số 6, Phường Linh Trung, Thành phố Thủ Đức, TP. Hồ Chí Minh', 22, 2300000, 2300000, 'SINGLE', 'DISPLAYING', 2, 1, 'P05', 3500, 70000, 50000, 20000, 0, 10.8688, 106.7782, 'Khu trọ an ninh, yên tĩnh, sạch sẽ, phù hợp cho các bạn sinh viên học tập. Có camera an ninh 24/24, cổng khóa từ, cách cổng ĐH Quốc Gia 500m.', NOW(), NOW())
ON DUPLICATE KEY UPDATE `status` = 'DISPLAYING';

-- 4. Ảnh phòng trọ (Room Images)
INSERT INTO `room_images` (`room_id`, `image_url`, `is_cover`) VALUES
(1, 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80', 1),
(1, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80', 0),
(2, 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80', 1),
(2, 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80', 0),
(3, 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80', 1),
(3, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80', 0),
(4, 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80', 1),
(4, 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80', 0),
(5, 'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=800&q=80', 1),
(5, 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=800&q=80', 0),
(6, 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef7?auto=format&fit=crop&w=800&q=80', 1);

-- 5. Tiện ích gán cho phòng (Room Amenities)
INSERT IGNORE INTO `room_amenities` (`room_id`, `amenity_id`) VALUES
(1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7), (1, 8), (1, 11),
(2, 1), (2, 2), (2, 3), (2, 6), (2, 8),
(3, 1), (3, 2), (3, 3), (3, 4), (3, 5), (3, 6), (3, 7), (3, 8), (3, 9), (3, 11),
(4, 1), (4, 2), (4, 3), (4, 4), (4, 6), (4, 7), (4, 10),
(5, 1), (5, 2), (5, 3), (5, 4), (5, 5), (5, 6), (5, 7), (5, 8), (5, 9), (5, 11), (5, 12),
(6, 1), (6, 6), (6, 7), (6, 11), (6, 12);
