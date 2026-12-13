-- ========================================================
-- Script nạp 20 dữ liệu phòng trọ mẫu tại Hà Nội
-- Hệ thống: RoomMatch (Tro)
-- ========================================================

START TRANSACTION;

-- Lấy ID động của 2 chủ trọ mẫu để tránh lỗi khóa ngoại (Foreign Key)
SET @landlord_1 = (SELECT id FROM users WHERE email = 'chutro.hanoi@gmail.com' LIMIT 1);
SET @landlord_2 = (SELECT id FROM users WHERE email = 'chutro.saigon@gmail.com' LIMIT 1);

-- Fallback nếu chưa có tài khoản chủ trọ mẫu, lấy ID chủ trọ đầu tiên
SET @landlord_1 = IFNULL(@landlord_1, (SELECT id FROM users WHERE role = 'LANDLORD' ORDER BY id ASC LIMIT 1));
SET @landlord_2 = IFNULL(@landlord_2, @landlord_1);

-- 1. Chèn 20 phòng trọ mẫu tại các quận Hà Nội
INSERT INTO rooms (
    landlord_id, room_name, address, area, price, deposit_amount, room_type,
    status, max_capacity, floor_number, room_number, electricity_price,
    water_price, internet_price, cleaning_fee, parking_fee, latitude, longitude,
    description, created_at, updated_at
) VALUES
(@landlord_1, 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa', 'Số 18, ngõ 27 Tạ Quang Bửu, phường Bách Khoa, quận Hai Bà Trưng, Hà Nội', 24.0, 3200000, 3200000, 'SINGLE', 'DISPLAYING', 2, 2, 'P201', 3500, 90000, 70000, 40000, 100000, 21.0058, 105.8442, 'Phòng gác lửng gọn gàng, có cửa sổ đón sáng, khu bếp riêng và nhà vệ sinh khép kín. Gần Đại học Bách khoa, chợ dân sinh và cửa hàng tiện lợi. Giờ giấc tự do, khu trọ có camera và khóa cổng.', NOW(), NOW()),
(@landlord_1, 'Studio ban công chill tại khu Cầu Giấy', 'Số 12, ngõ 68 Cầu Giấy, phường Quan Hoa, quận Cầu Giấy, Hà Nội', 32.0, 5800000, 5800000, 'STUDIO', 'DISPLAYING', 2, 4, 'P402', 4000, 100000, 80000, 40000, 120000, 21.0356, 105.7998, 'Studio thiết kế hiện đại, ban công riêng, cửa kính lớn và khu bếp tiện dụng. Gần công viên Nghĩa Đô, siêu thị và tuyến xe buýt. Có điều hòa, nóng lạnh, khóa cửa vân tay; sinh hoạt tự do, khu vực yên tĩnh.', NOW(), NOW()),
(@landlord_2, 'Phòng đôi rộng rãi gần Hồ Tây', 'Số 35, ngõ 189 Trích Sài, phường Bưởi, quận Tây Hồ, Hà Nội', 28.0, 4500000, 4500000, 'DOUBLE', 'DISPLAYING', 2, 3, 'P305', 3800, 90000, 60000, 35000, 100000, 21.0581, 105.8158, 'Phòng rộng, bố trí được hai giường đơn hoặc giường đôi, có cửa sổ thoáng. Di chuyển thuận tiện ra Hồ Tây, quán ăn và cửa hàng tiện ích. Nhà vệ sinh khép kín, có chỗ để xe và camera khu vực chung.', NOW(), NOW()),
(@landlord_2, 'Căn hộ mini đủ nội thất tại Đống Đa', 'Số 9, ngõ 72 Nguyễn Chí Thanh, phường Láng Thượng, quận Đống Đa, Hà Nội', 38.0, 6900000, 6900000, 'APARTMENT', 'DISPLAYING', 3, 5, 'P503', 4000, 100000, 90000, 50000, 150000, 21.0238, 105.8097, 'Căn hộ mini có giường, tủ quần áo, bàn làm việc, tủ lạnh và bếp riêng. Khu vực gần trường đại học, bệnh viện, siêu thị và nhiều tuyến xe buýt. Tòa nhà có thang máy, camera và khóa cửa an toàn.', NOW(), NOW()),
(@landlord_1, 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 'Số 22, ngõ 20 Mỹ Đình, phường Mỹ Đình 2, quận Nam Từ Liêm, Hà Nội', 20.0, 2600000, 2600000, 'SINGLE', 'DISPLAYING', 2, 2, 'P203', 3500, 80000, 50000, 30000, 100000, 21.0287, 105.7708, 'Phòng phù hợp sinh viên hoặc người đi làm, có cửa sổ, khu vệ sinh riêng và chỗ nấu ăn cơ bản. Gần bến xe Mỹ Đình, cửa hàng tiện lợi và quán ăn bình dân. Cổng có khóa, giờ giấc tự do.', NOW(), NOW()),
(@landlord_2, 'Studio cửa sổ lớn tại Nam Từ Liêm', 'Số 16, ngõ 63 Lê Đức Thọ, phường Mỹ Đình 2, quận Nam Từ Liêm, Hà Nội', 30.0, 5200000, 5200000, 'STUDIO', 'DISPLAYING', 2, 4, 'P401', 4000, 95000, 70000, 40000, 120000, 21.0299, 105.7654, 'Studio có cửa sổ lớn, nội thất cơ bản, điều hòa và bình nóng lạnh. Khu vực nhiều văn phòng, quán ăn và phòng tập. Có chỗ để xe, camera an ninh và khu sinh hoạt sạch sẽ.', NOW(), NOW()),
(@landlord_1, 'Phòng trọ yên tĩnh gần Đại học Thương mại', 'Số 7, ngõ 79 Hồ Tùng Mậu, phường Mai Dịch, quận Cầu Giấy, Hà Nội', 22.0, 2900000, 2900000, 'SINGLE', 'DISPLAYING', 2, 3, 'P302', 3600, 85000, 60000, 35000, 100000, 21.0376, 105.7756, 'Phòng gọn gàng, có gác để đồ, cửa sổ thông thoáng và nhà vệ sinh khép kín. Gần Đại học Thương mại, trường học và các tuyến xe buýt. Khu trọ có camera, khu để xe riêng và giờ giấc tự do.', NOW(), NOW()),
(@landlord_2, 'Căn hộ mini có bếp riêng tại Thanh Xuân', 'Số 28, ngõ 168 Nguyễn Xiển, phường Hạ Đình, quận Thanh Xuân, Hà Nội', 42.0, 7500000, 7500000, 'APARTMENT', 'DISPLAYING', 3, 6, 'P602', 4000, 100000, 90000, 50000, 150000, 20.9917, 105.8018, 'Căn hộ có phòng ngủ, khu tiếp khách và bếp riêng, phù hợp người đi làm hoặc cặp đôi. Gần siêu thị, cửa hàng tiện lợi và đường vành đai. Tòa nhà có thang máy, camera và khu để xe có mái che.', NOW(), NOW()),
(@landlord_1, 'Phòng có ban công gần Royal City', 'Số 41, ngõ 102 Trường Chinh, phường Phương Mai, quận Đống Đa, Hà Nội', 26.0, 4300000, 4300000, 'DOUBLE', 'DISPLAYING', 2, 3, 'P303', 3800, 90000, 70000, 40000, 100000, 20.9991, 105.8266, 'Phòng có ban công nhỏ, đón gió tự nhiên, nội thất cơ bản và nhà vệ sinh riêng. Thuận tiện đi đến trung tâm thương mại, bệnh viện và các tuyến đường lớn. Có khóa cổng, camera khu vực chung và giờ giấc tự do.', NOW(), NOW()),
(@landlord_2, 'Phòng khép kín gần Đại học Quốc gia Hà Nội', 'Số 14, ngõ 175 Xuân Thủy, phường Dịch Vọng Hậu, quận Cầu Giấy, Hà Nội', 23.0, 3300000, 3300000, 'SINGLE', 'DISPLAYING', 2, 2, 'P204', 3500, 85000, 50000, 30000, 100000, 21.0379, 105.7827, 'Phòng khép kín, có khu nấu ăn, cửa sổ và chỗ để xe. Gần các trường đại học, siêu thị mini và quán ăn sinh viên. Khu nhà có camera, cổng khóa và không gian sinh hoạt tương đối yên tĩnh.', NOW(), NOW()),
(@landlord_1, 'Phòng gác lửng tiện nghi tại Hà Đông', 'Số 19, ngõ 4 Tô Hiệu, phường Nguyễn Trãi, quận Hà Đông, Hà Nội', 27.0, 3500000, 3500000, 'SINGLE', 'DISPLAYING', 2, 3, 'P301', 3600, 85000, 60000, 35000, 100000, 20.9716, 105.7771, 'Phòng có gác lửng giúp tối ưu diện tích, bếp riêng và nhà vệ sinh khép kín. Gần chợ, siêu thị và ga đường sắt đô thị. Có khu để xe, camera và giờ giấc tự do.', NOW(), NOW()),
(@landlord_2, 'Studio hiện đại gần Công viên Cầu Giấy', 'Số 5, ngõ 82 Duy Tân, phường Dịch Vọng Hậu, quận Cầu Giấy, Hà Nội', 35.0, 6500000, 6500000, 'STUDIO', 'DISPLAYING', 2, 5, 'P501', 4000, 100000, 80000, 45000, 120000, 21.0291, 105.7894, 'Studio sáng thoáng với khu bếp riêng, tủ quần áo và không gian làm việc. Gần cụm văn phòng Duy Tân, công viên và nhiều lựa chọn ăn uống. Có thang máy, camera và khóa cửa an toàn.', NOW(), NOW()),
(@landlord_1, 'Phòng ở ghép sạch sẽ gần Bến xe Giáp Bát', 'Số 30, ngõ 4 Kim Đồng, phường Giáp Bát, quận Hoàng Mai, Hà Nội', 36.0, 2400000, 2400000, 'DORM', 'DISPLAYING', 4, 2, 'P205', 3500, 80000, 50000, 30000, 100000, 20.9766, 105.8417, 'Phòng ở ghép có diện tích thoáng, khu vệ sinh chung được vệ sinh định kỳ và chỗ để xe. Gần bến xe, chợ và các cửa hàng tiện lợi. Có nội quy sinh hoạt rõ ràng, camera ở khu vực chung.', NOW(), NOW()),
(@landlord_2, 'Nhà nguyên căn nhỏ có sân tại Long Biên', 'Số 8, ngõ 90 Nguyễn Văn Cừ, phường Bồ Đề, quận Long Biên, Hà Nội', 58.0, 7800000, 7800000, 'HOUSE', 'DISPLAYING', 4, 2, 'N201', 4000, 100000, 80000, 50000, 0, 21.0473, 105.8774, 'Nhà nguyên căn có khu sinh hoạt riêng, bếp, phòng ngủ và khoảng sân nhỏ để xe. Khu dân cư yên tĩnh, gần chợ và cầu Chương Dương. Phù hợp gia đình nhỏ hoặc nhóm bạn; vui lòng trao đổi trước về số người ở.', NOW(), NOW()),
(@landlord_1, 'Phòng trọ sáng thoáng gần Hồ Gươm', 'Số 17, ngõ 36 Hàng Bông, phường Hàng Gai, quận Hoàn Kiếm, Hà Nội', 19.0, 4800000, 4800000, 'SINGLE', 'DISPLAYING', 2, 3, 'P306', 4000, 100000, 80000, 40000, 120000, 21.0310, 105.8498, 'Phòng nhỏ gọn tại khu vực trung tâm, có cửa sổ và nội thất cơ bản. Gần Hồ Gươm, phố đi bộ, cửa hàng tiện lợi và các tuyến xe buýt. Khu nhà có khóa cửa và camera ở lối đi chung.', NOW(), NOW()),
(@landlord_2, 'Căn hộ ban công thoáng tại Ba Đình', 'Số 26, ngõ 135 Đội Cấn, phường Ngọc Hà, quận Ba Đình, Hà Nội', 40.0, 7200000, 7200000, 'APARTMENT', 'DISPLAYING', 3, 5, 'P502', 4000, 100000, 90000, 50000, 150000, 21.0346, 105.8234, 'Căn hộ có ban công, bếp riêng, tủ lạnh và điều hòa. Khu vực có nhiều cửa hàng, quán ăn và kết nối thuận tiện đến trung tâm. Có thang máy, camera và chỗ để xe trong tòa nhà.', NOW(), NOW()),
(@landlord_1, 'Phòng đôi gần Đại học Thủy lợi', 'Số 11, ngõ 95 Chùa Bộc, phường Trung Liệt, quận Đống Đa, Hà Nội', 25.0, 3900000, 3900000, 'DOUBLE', 'DISPLAYING', 2, 4, 'P403', 3700, 90000, 60000, 35000, 100000, 21.0087, 105.8262, 'Phòng phù hợp hai người, có cửa sổ, khu nấu ăn và nhà vệ sinh khép kín. Gần các trường đại học, cửa hàng tiện lợi và điểm xe buýt. Có chỗ để xe, camera khu vực chung và giờ giấc tự do.', NOW(), NOW()),
(@landlord_2, 'Studio tối giản gần Aeon Mall Hà Đông', 'Số 23, ngõ 8 Quang Trung, phường Quang Trung, quận Hà Đông, Hà Nội', 33.0, 5400000, 5400000, 'STUDIO', 'DISPLAYING', 2, 4, 'P404', 3800, 95000, 70000, 40000, 120000, 20.9710, 105.7786, 'Studio bố trí tối giản với khu bếp, tủ quần áo và không gian làm việc. Gần tuyến đường lớn, chợ và các cửa hàng mua sắm. Có khóa cửa an toàn, camera và khu để xe riêng.', NOW(), NOW()),
(@landlord_1, 'Phòng tiện nghi gần Công viên Thống Nhất', 'Số 6, ngõ 121 Lê Thanh Nghị, phường Đồng Tâm, quận Hai Bà Trưng, Hà Nội', 29.0, 4100000, 4100000, 'DOUBLE', 'DISPLAYING', 2, 3, 'P307', 3700, 90000, 65000, 35000, 100000, 21.0004, 105.8470, 'Phòng có nội thất cơ bản, cửa sổ thoáng, bếp và nhà vệ sinh riêng. Gần công viên, trường đại học, chợ và cửa hàng tiện lợi. Có khu để xe, camera lối đi chung và giờ giấc sinh hoạt tự do.', NOW(), NOW()),
(@landlord_2, 'Phòng rộng có sân phơi tại Bắc Từ Liêm', 'Số 32, ngõ 59 Phạm Văn Đồng, phường Mai Dịch, quận Bắc Từ Liêm, Hà Nội', 31.0, 3600000, 3600000, 'SINGLE', 'DISPLAYING', 3, 2, 'P206', 3600, 85000, 60000, 35000, 100000, 21.0450, 105.7794, 'Phòng rộng, có khu phơi đồ thông thoáng, bếp riêng và nhà vệ sinh khép kín. Gần đường Phạm Văn Đồng, chợ và các tuyến xe buýt. Khu nhà có camera, chỗ để xe và lối đi chung sạch sẽ.', NOW(), NOW());

-- 2. Ảnh đại diện phòng trọ
INSERT INTO room_images (room_id, image_url, is_cover)
SELECT r.id, x.image_url, x.is_cover
FROM (
    SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa' AS room_name, 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=85' AS image_url, 1 AS is_cover
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng đôi rộng rãi gần Hồ Tây', 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Studio cửa sổ lớn tại Nam Từ Liêm', 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng trọ yên tĩnh gần Đại học Thương mại', 'https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Căn hộ mini có bếp riêng tại Thanh Xuân', 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng có ban công gần Royal City', 'https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng khép kín gần Đại học Quốc gia Hà Nội', 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng gác lửng tiện nghi tại Hà Đông', 'https://images.unsplash.com/photo-1616486029423-aaa4789e8c9a?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Studio hiện đại gần Công viên Cầu Giấy', 'https://images.unsplash.com/photo-1600210491369-e753d80a41f3?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng ở ghép sạch sẽ gần Bến xe Giáp Bát', 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Nhà nguyên căn nhỏ có sân tại Long Biên', 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng trọ sáng thoáng gần Hồ Gươm', 'https://images.unsplash.com/photo-1617104678098-de229db51175?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Căn hộ ban công thoáng tại Ba Đình', 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng đôi gần Đại học Thủy lợi', 'https://images.unsplash.com/photo-1616486029423-aaa4789e8c9a?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Studio tối giản gần Aeon Mall Hà Đông', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng tiện nghi gần Công viên Thống Nhất', 'https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1200&q=85', 1
    UNION ALL SELECT 'Phòng rộng có sân phơi tại Bắc Từ Liêm', 'https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1200&q=85', 1
) AS x
JOIN rooms r ON r.room_name = x.room_name
WHERE NOT EXISTS (
    SELECT 1 FROM room_images ri WHERE ri.room_id = r.id AND ri.image_url = x.image_url
);

-- 3. Tiện ích phòng trọ
INSERT INTO room_amenities (room_id, amenity_id)
SELECT r.id, a.amenity_id
FROM (
    SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa' AS room_name, 1 AS amenity_id
    UNION ALL SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa', 2
    UNION ALL SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa', 3
    UNION ALL SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa', 6
    UNION ALL SELECT 'Phòng trọ gác lửng thoáng sáng gần Đại học Bách khoa', 12
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 1
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 2
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 3
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 5
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 8
    UNION ALL SELECT 'Studio ban công chill tại khu Cầu Giấy', 9
    UNION ALL SELECT 'Phòng đôi rộng rãi gần Hồ Tây', 1
    UNION ALL SELECT 'Phòng đôi rộng rãi gần Hồ Tây', 2
    UNION ALL SELECT 'Phòng đôi rộng rãi gần Hồ Tây', 3
    UNION ALL SELECT 'Phòng đôi rộng rãi gần Hồ Tây', 6
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 1
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 2
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 3
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 4
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 5
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 8
    UNION ALL SELECT 'Căn hộ mini đủ nội thất tại Đống Đa', 9
    UNION ALL SELECT 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 1
    UNION ALL SELECT 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 3
    UNION ALL SELECT 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 6
    UNION ALL SELECT 'Phòng nhỏ xinh gần bến xe Mỹ Đình', 12
) AS a
JOIN rooms r ON r.room_name = a.room_name
WHERE NOT EXISTS (
    SELECT 1 FROM room_amenities ra WHERE ra.room_id = r.id AND ra.amenity_id = a.amenity_id
);

COMMIT;
