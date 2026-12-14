-- 50 phòng mẫu RoomMatch tại Hà Nội. Chạy nguyên khối DO trên PostgreSQL.
-- Địa chỉ và tọa độ: © OpenStreetMap contributors (ODbL), trích xuất Geofabrik.
-- https://www.openstreetmap.org/copyright | https://download.geofabrik.de/asia/vietnam.html
-- Đối chiếu địa giới trước 01/07/2025: https://github.com/IchigoMazone/geojson-hanoi-data
-- Giá, phòng cho thuê, tiện ích và ảnh minh họa là dữ liệu thử nghiệm.
DO $seed_hanoi_50$
DECLARE
    verified_ids bigint[];
    other_ids bigint[];
    owners bigint[];
    owner_id bigint;
    amenity_ids bigint[];
    new_id bigint;
    added integer := 0;
    item record;
BEGIN
    -- Tuần tự hóa các lần chạy đồng thời của cùng bộ seed.
    PERFORM pg_advisory_xact_lock(hashtext('roommatch.seed_hanoi_50_rooms'));

    SELECT array_agg(id ORDER BY id) FILTER (WHERE ekyc_status = 'VERIFIED'),
           array_agg(id ORDER BY id) FILTER (WHERE ekyc_status IS DISTINCT FROM 'VERIFIED')
    INTO verified_ids, other_ids
    FROM users WHERE role = 'LANDLORD';

    SELECT array_agg(id ORDER BY id) INTO amenity_ids FROM amenities;
    IF verified_ids IS NULL AND other_ids IS NULL THEN
        RAISE EXCEPTION 'Không có tài khoản LANDLORD';
    END IF;
    IF COALESCE(cardinality(amenity_ids), 0) < 3 THEN
        RAISE EXCEPTION 'Cần ít nhất 3 tiện ích có sẵn';
    END IF;

    FOR item IN
        SELECT * FROM (VALUES
            (1, 'Phòng đơn 16 m² tầng 1 tại Liễu Giai, Ba Đình', 'Số 10, ngõ 9, phố Liễu Giai, phường Liễu Giai, quận Ba Đình, Hà Nội', 21.0349669, 105.8147864, 'SINGLE', 2200000, 16, 1, 1, '1522771739844-6a9f6d5f14af'),
            (2, 'Phòng đôi 26 m² tầng 4 tại Lê Hồng Phong, Ba Đình', 'Số 24, ngõ 71, phố Lê Hồng Phong, phường Đội Cấn, quận Ba Đình, Hà Nội', 21.0340527, 105.8329334, 'DOUBLE', 3500000, 26, 2, 4, '1560185127-6ed189bf02f4'),
            (3, 'Studio 32 m² tầng 7 tại Ngọc Hà, Ba Đình', 'Số 166, ngõ 158, phố Ngọc Hà, phường Ngọc Hà, quận Ba Đình, Hà Nội', 21.0379936, 105.8254153, 'STUDIO', 4750000, 32, 2, 7, '1522708323590-d24dbb6b0267'),
            (4, 'Căn hộ mini 42 m² tầng 3 tại Hoàng Hoa Thám, Ba Đình', 'Số 78, ngõ 189, phố Hoàng Hoa Thám, phường Liễu Giai, quận Ba Đình, Hà Nội', 21.0405182, 105.8199994, 'APARTMENT', 6300000, 42, 3, 3, '1502672260266-1c1ef2d93688'),
            (5, 'Phòng ký túc xá 18 m² tầng 6 tại Đào Duy Từ, Hoàn Kiếm', 'Số 10, ngõ Đào Duy Từ, phố Đào Duy Từ, phường Hàng Buồm, quận Hoàn Kiếm, Hà Nội', 21.0354655, 105.8525112, 'DORM', 1600000, 18, 4, 6, '1555854877-bab0e564b8d5'),
            (6, 'Nhà nguyên căn 60 m² tại Hà Trung, Hoàn Kiếm', 'Số 30, ngõ Hà Trung, phố Hà Trung, phường Hàng Bông, quận Hoàn Kiếm, Hà Nội', 21.0304068, 105.8457973, 'HOUSE', 8500000, 60, 4, 1, '1600047509807-ba8f99d2cdde'),
            (7, 'Phòng đôi 29 m² tầng 6 tại Bảo Khánh, Hoàn Kiếm', 'Số 3B, ngõ Bảo Khánh, phố Bảo Khánh, phường Hàng Trống, quận Hoàn Kiếm, Hà Nội', 21.0305161, 105.8505276, 'DOUBLE', 4200000, 29, 3, 6, '1618773928121-c32242e63f39'),
            (8, 'Studio 35 m² tầng 2 tại Phan Huy Chú, Hoàn Kiếm', 'Số 4, ngõ Phan Huy Chú, phố Phan Huy Chú, phường Phan Chu Trinh, quận Hoàn Kiếm, Hà Nội', 21.0201505, 105.857626, 'STUDIO', 5200000, 35, 3, 2, '1560448204-603b3fc33ddc'),
            (9, 'Căn hộ mini 40 m² tầng 5 tại Trường Chinh, Đống Đa', 'Số 64, ngõ 102, đường Trường Chinh, phường Phương Mai, quận Đống Đa, Hà Nội', 21.0008391, 105.8376456, 'APARTMENT', 5900000, 40, 4, 5, '1600210491369-e753d80a41f3'),
            (10, 'Phòng ký túc xá 21 m² tầng 1 tại Tôn Đức Thắng, Đống Đa', 'Số 3, ngõ 107A, phố Tôn Đức Thắng, phường Hàng Bột, quận Đống Đa, Hà Nội', 21.0239756, 105.8327453, 'DORM', 1700000, 21, 4, 1, '1616486338812-3dadae4b4ace'),
            (11, 'Nhà nguyên căn 53 m² tại Chùa Láng, Đống Đa', 'Số 16, ngõ 80, phố Chùa Láng, phường Láng Thượng, quận Đống Đa, Hà Nội', 21.025465, 105.8069556, 'HOUSE', 7300000, 53, 4, 1, '1600607687939-ce8a6c25118c'),
            (12, 'Phòng đơn 20 m² tầng 7 tại Phạm Ngọc Thạch, Đống Đa', 'Số 35, ngõ 101, phố Phạm Ngọc Thạch, phường Kim Liên, quận Đống Đa, Hà Nội', 21.0062933, 105.832697, 'SINGLE', 2600000, 20, 2, 7, '1505693416388-ac5ce068fe85'),
            (13, 'Studio 25 m² tầng 4 tại Nguyễn Phúc Lai, Đống Đa', 'Số 44, ngõ 82, phố Nguyễn Phúc Lai, phường Ô Chợ Dừa, quận Đống Đa, Hà Nội', 21.0203836, 105.8204079, 'STUDIO', 3800000, 25, 2, 4, '1560448204-e02f11c3d0e2'),
            (14, 'Căn hộ mini 45 m² tầng 7 tại Trương Định, Hai Bà Trưng', 'Số 35, ngõ 58, đường Trương Định, phường Trương Định, quận Hai Bà Trưng, Hà Nội', 20.9944262, 105.8490179, 'APARTMENT', 6800000, 45, 3, 7, '1600210492486-724fe5c67fb0'),
            (15, 'Phòng ký túc xá 24 m² tầng 3 tại Vân Hồ 2, Hai Bà Trưng', 'Số 19, ngõ 55, phố Vân Hồ 2, phường Lê Đại Hành, quận Hai Bà Trưng, Hà Nội', 21.0105238, 105.8465789, 'DORM', 1800000, 24, 4, 3, '1600607687644-c7171b42498f'),
            (16, 'Nhà nguyên căn 57 m² tại Vọng, Hai Bà Trưng', 'Số 56, ngõ 259, phố Vọng, phường Đồng Tâm, quận Hai Bà Trưng, Hà Nội', 20.9944311, 105.842643, 'HOUSE', 7900000, 57, 4, 1, '1600607687920-4e2a09cf159d'),
            (17, 'Phòng đơn 21 m² tầng 2 tại Bùi Ngọc Dương, Hai Bà Trưng', 'Số 36, ngõ 8, phố Bùi Ngọc Dương, phường Bạch Mai, quận Hai Bà Trưng, Hà Nội', 21.0012856, 105.8534235, 'SINGLE', 2950000, 21, 1, 2, '1505691938895-1758d7feb511'),
            (18, 'Phòng đôi 27 m² tầng 5 tại Đỗ Quang, Cầu Giấy', 'Số 10, ngõ 52, phố Đỗ Quang, phường Trung Hòa, quận Cầu Giấy, Hà Nội', 21.010206, 105.8024296, 'DOUBLE', 3750000, 27, 2, 5, '1560185007-c5ca9d2c014d'),
            (19, 'Căn hộ mini 49 m² tầng 2 tại Nguyễn Khang, Cầu Giấy', 'Số 35, ngõ 381, phố Nguyễn Khang, phường Yên Hòa, quận Cầu Giấy, Hà Nội', 21.0277305, 105.7961695, 'APARTMENT', 7200000, 49, 4, 2, '1616486029423-aaa4789e8c9a'),
            (20, 'Phòng ký túc xá 27 m² tầng 5 tại Dịch Vọng Hậu, Cầu Giấy', 'Số 4, ngõ 82, phố Dịch Vọng Hậu, phường Dịch Vọng Hậu, quận Cầu Giấy, Hà Nội', 21.0297845, 105.7850495, 'DORM', 1900000, 27, 4, 5, '1617104678098-de229db51175'),
            (21, 'Nhà nguyên căn 46 m² tại Dương Quảng Hàm, Cầu Giấy', 'Số 47, ngõ 167, phố Dương Quảng Hàm, phường Quan Hoa, quận Cầu Giấy, Hà Nội', 21.0381617, 105.7997585, 'HOUSE', 6200000, 46, 4, 1, '1600566753086-00f18fb6b3ea'),
            (22, 'Phòng đơn 18 m² tầng 4 tại Nguyễn Đình Hoàn, Cầu Giấy', 'Số 30, ngõ 152, phố Nguyễn Đình Hoàn, phường Nghĩa Đô, quận Cầu Giấy, Hà Nội', 21.0410606, 105.8044952, 'SINGLE', 2350000, 18, 2, 4, '1595526114035-0d45ed16cfbf'),
            (23, 'Phòng đôi 25 m² tầng 7 tại Vương Thừa Vũ, Thanh Xuân', 'Số 20, ngõ 164, ngách 85, phố Vương Thừa Vũ, phường Khương Trung, quận Thanh Xuân, Hà Nội', 20.9958339, 105.8188141, 'DOUBLE', 3300000, 25, 3, 7, '1586023492125-27b2c045efd7'),
            (24, 'Studio 30 m² tầng 3 tại Kim Giang, Thanh Xuân', 'Số 22, ngõ 66, phố Kim Giang, phường Kim Giang, quận Thanh Xuân, Hà Nội', 20.9813325, 105.8137639, 'STUDIO', 4600000, 30, 3, 3, '1615874959474-d609969a20ed'),
            (25, 'Phòng ký túc xá 19 m² tầng 7 tại Hoàng Ngân, Thanh Xuân', 'Số 66, ngõ 73, phố Hoàng Ngân, phường Nhân Chính, quận Thanh Xuân, Hà Nội', 21.0051888, 105.8082399, 'DORM', 1650000, 19, 4, 7, '1555854877-bab0e564b8d5'),
            (26, 'Nhà nguyên căn 55 m² tại Bùi Xương Trạch, Thanh Xuân', 'Số 38, ngõ 358, ngách 25, hẻm 86, phố Bùi Xương Trạch, phường Khương Đình, quận Thanh Xuân, Hà Nội', 20.9823138, 105.8184937, 'HOUSE', 8000000, 55, 4, 1, '1600047509807-ba8f99d2cdde'),
            (27, 'Phòng đơn 23 m² tầng 6 tại Âu Cơ, Tây Hồ', 'Số 139, ngõ 464, đường Âu Cơ, phường Phú Thượng, quận Tây Hồ, Hà Nội', 21.0878006, 105.8210713, 'SINGLE', 3250000, 23, 1, 6, '1616594039964-ae9021a400a0'),
            (28, 'Phòng đôi 28 m² tầng 2 tại Tứ Liên, Tây Hồ', 'Số 7, ngõ 84, phố Tứ Liên, phường Tứ Liên, quận Tây Hồ, Hà Nội', 21.0648167, 105.8361163, 'DOUBLE', 3900000, 28, 2, 2, '1617104678098-de229db51175'),
            (29, 'Studio 28 m² tầng 5 tại Đặng Thai Mai, Tây Hồ', 'Số 2A, ngõ 12, phố Đặng Thai Mai, phường Quảng An, quận Tây Hồ, Hà Nội', 21.0631814, 105.8243292, 'STUDIO', 4300000, 28, 2, 5, '1522708323590-d24dbb6b0267'),
            (30, 'Căn hộ mini 38 m² tầng 1 tại An Dương, Tây Hồ', 'Số 5, ngõ 32, phố An Dương, phường Yên Phụ, quận Tây Hồ, Hà Nội', 21.0513415, 105.84122, 'APARTMENT', 5700000, 38, 3, 1, '1502672260266-1c1ef2d93688'),
            (31, 'Nhà nguyên căn 49 m² tại Kim Giang, Hoàng Mai', 'Số 158, ngõ 168, phố Kim Giang, phường Đại Kim, quận Hoàng Mai, Hà Nội', 20.9788886, 105.8144966, 'HOUSE', 6600000, 49, 4, 1, '1600607687939-ce8a6c25118c'),
            (32, 'Phòng đơn 19 m² tầng 1 tại Giáp Nhị, Hoàng Mai', 'Số 49, ngõ 141, phố Giáp Nhị, phường Thịnh Liệt, quận Hoàng Mai, Hà Nội', 20.9767309, 105.8479319, 'SINGLE', 2850000, 19, 2, 1, '1522771739844-6a9f6d5f14af'),
            (33, 'Phòng đôi 24 m² tầng 4 tại Giải Phóng, Hoàng Mai', 'Số 110, ngõ 553, đường Giải Phóng, phường Giáp Bát, quận Hoàng Mai, Hà Nội', 20.9890701, 105.8434826, 'DOUBLE', 3100000, 24, 3, 4, '1560185127-6ed189bf02f4'),
            (34, 'Studio 34 m² tầng 7 tại Tam Trinh, Hoàng Mai', 'Số 9, ngõ 293, đường Tam Trinh, phường Hoàng Văn Thụ, quận Hoàng Mai, Hà Nội', 20.9877104, 105.8640261, 'STUDIO', 5400000, 34, 3, 7, '1560448204-603b3fc33ddc'),
            (35, 'Căn hộ mini 44 m² tầng 3 tại Ngọc Lâm, Long Biên', 'Số 61, ngõ 2, phố Ngọc Lâm, phường Ngọc Lâm, quận Long Biên, Hà Nội', 21.0427201, 105.8657065, 'APARTMENT', 6200000, 44, 4, 3, '1600210491369-e753d80a41f3'),
            (36, 'Phòng ký túc xá 23 m² tầng 6 tại Thạch Cầu, Long Biên', 'Số 72, ngõ 56, phố Thạch Cầu, phường Long Biên, quận Long Biên, Hà Nội', 21.0239824, 105.8791552, 'DORM', 1850000, 23, 4, 6, '1616486338812-3dadae4b4ace'),
            (37, 'Phòng đơn 17 m² tầng 3 tại Cổ Linh, Long Biên', 'Số 1, ngõ 206, đường Cổ Linh, phường Long Biên, quận Long Biên, Hà Nội', 21.0247773, 105.8987657, 'SINGLE', 1800000, 17, 1, 3, '1505693416388-ac5ce068fe85'),
            (38, 'Phòng đôi 23 m² tầng 6 tại Kim Quan Thượng, Long Biên', 'Số B2-10, ngõ 56, phố Kim Quan Thượng, phường Việt Hưng, quận Long Biên, Hà Nội', 21.054733, 105.9030157, 'DOUBLE', 2800000, 23, 2, 6, '1618773928121-c32242e63f39'),
            (39, 'Studio 27 m² tầng 2 tại Lụa, Hà Đông', 'Số 10, ngõ 39, ngách 32, phố Lụa, phường Vạn Phúc, quận Hà Đông, Hà Nội', 20.9824424, 105.7747468, 'STUDIO', 4100000, 27, 2, 2, '1560448204-e02f11c3d0e2'),
            (40, 'Căn hộ mini 36 m² tầng 5 tại 19 Tháng 5, Hà Đông', 'Số 4, ngõ 146, ngách 76, đường 19 Tháng 5, phường Văn Quán, quận Hà Đông, Hà Nội', 20.9744801, 105.7839704, 'APARTMENT', 5300000, 36, 3, 5, '1600210492486-724fe5c67fb0'),
            (41, 'Phòng ký túc xá 28 m² tầng 1 tại Xổm, Hà Đông', 'Số 2-4, ngõ 4, phố Xổm, phường Phú Lãm, quận Hà Đông, Hà Nội', 20.9472744, 105.756048, 'DORM', 1950000, 28, 4, 1, '1600607687644-c7171b42498f'),
            (42, 'Nhà nguyên căn 51 m² tại Cầu Bươu, Hà Đông', 'Số F1, ngõ 112, đường Cầu Bươu, phường Kiến Hưng, quận Hà Đông, Hà Nội', 20.9596789, 105.8013866, 'HOUSE', 7500000, 51, 4, 1, '1600607687920-4e2a09cf159d'),
            (43, 'Phòng đôi 27 m² tầng 1 tại Cầu Cốc, Nam Từ Liêm', 'Số 71, ngõ 201, phố Cầu Cốc, phường Tây Mỗ, quận Nam Từ Liêm, Hà Nội', 20.9987704, 105.745036, 'DOUBLE', 3650000, 27, 3, 1, '1560185007-c5ca9d2c014d'),
            (44, 'Studio 31 m² tầng 4 tại Tây Mỗ, Nam Từ Liêm', 'Số 71, ngõ 180, phố Tây Mỗ, phường Tây Mỗ, quận Nam Từ Liêm, Hà Nội', 21.001621, 105.7478258, 'STUDIO', 4950000, 31, 3, 4, '1615874959474-d609969a20ed'),
            (45, 'Căn hộ mini 48 m² tầng 7 tại Mỹ Đình, Nam Từ Liêm', 'Số 87, ngõ 322, phố Mỹ Đình, phường Mỹ Đình 1, quận Nam Từ Liêm, Hà Nội', 21.0224158, 105.7719095, 'APARTMENT', 7500000, 48, 4, 7, '1616486029423-aaa4789e8c9a'),
            (46, 'Phòng ký túc xá 22 m² tầng 3 tại Nguyễn Văn Giáp, Nam Từ Liêm', 'Số 1, ngõ 104, đường Nguyễn Văn Giáp, phường Cầu Diễn, quận Nam Từ Liêm, Hà Nội', 21.0364834, 105.759268, 'DORM', 1750000, 22, 4, 3, '1586023492125-27b2c045efd7'),
            (47, 'Nhà nguyên căn 58 m² tại Cầu Diễn, Bắc Từ Liêm', 'Số 23, ngõ 136, đường Cầu Diễn, phường Minh Khai, quận Bắc Từ Liêm, Hà Nội', 21.0502491, 105.7421228, 'HOUSE', 8100000, 58, 4, 1, '1600566753086-00f18fb6b3ea'),
            (48, 'Phòng đơn 22 m² tầng 2 tại Cổ Nhuế, Bắc Từ Liêm', 'Số 56, ngõ 43, phố Cổ Nhuế, phường Cổ Nhuế 2, quận Bắc Từ Liêm, Hà Nội', 21.0591206, 105.7810767, 'SINGLE', 3100000, 22, 2, 2, '1505691938895-1758d7feb511'),
            (49, 'Phòng đơn 18 m² tầng 6 tại Đỗ Nhuận, Bắc Từ Liêm', 'Số 24, ngõ 1, phố Đỗ Nhuận, phường Xuân Đỉnh, quận Bắc Từ Liêm, Hà Nội', 21.0685613, 105.788018, 'SINGLE', 2450000, 18, 1, 6, '1595526114035-0d45ed16cfbf'),
            (50, 'Phòng đôi 30 m² tầng 2 tại Phú Diễn, Bắc Từ Liêm', 'Số 85, ngõ 139, phố Phú Diễn, phường Phú Diễn, quận Bắc Từ Liêm, Hà Nội', 21.0464246, 105.7615539, 'DOUBLE', 4450000, 30, 2, 2, '1616594039964-ae9021a400a0')
        ) AS sample(seq, room_name, address, latitude, longitude, room_type, price, area, capacity, floor_no, photo)
        ORDER BY seq
    LOOP
        -- Xen kẽ hai nhóm eKYC và luân phiên trong từng nhóm.
        IF verified_ids IS NOT NULL AND other_ids IS NOT NULL THEN
            owners := CASE WHEN item.seq % 2 = 1 THEN verified_ids ELSE other_ids END;
            owner_id := owners[1 + ((item.seq - 1) / 2) % cardinality(owners)];
        ELSE
            owners := COALESCE(verified_ids, other_ids);
            owner_id := owners[1 + (item.seq - 1) % cardinality(owners)];
        END IF;

        INSERT INTO rooms (
            landlord_id, room_name, address, latitude, longitude, room_type, status,
            price, deposit_amount, area, max_capacity, floor_number, room_number,
            electricity_price, water_price, internet_price, cleaning_fee, parking_fee,
            description, created_at, updated_at
        )
        SELECT owner_id, item.room_name, item.address, item.latitude, item.longitude,
               item.room_type, 'DISPLAYING', item.price, item.price, item.area,
               item.capacity, item.floor_no, 'HN50-' || lpad(item.seq::text, 2, '0'),
               3500, 80000, 60000, 30000, 100000,
               format('Tin mẫu để thử nghiệm, không nhận đặt cọc. %s m², tầng %s, tối đa %s người. Giá thuê chưa gồm điện, nước và phí dịch vụ. Ảnh minh họa từ Unsplash.',
                      item.area, item.floor_no, item.capacity),
               CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        WHERE NOT EXISTS (SELECT 1 FROM rooms r WHERE r.room_name = item.room_name)
        RETURNING id INTO new_id;

        -- Chỉ thêm ảnh và tiện ích cho ID vừa được INSERT.
        IF FOUND THEN
            INSERT INTO room_images (room_id, image_url, is_cover)
            VALUES (new_id, 'https://images.unsplash.com/photo-' || item.photo ||
                    '?auto=format&fit=crop&w=1000&q=80', true);

            INSERT INTO room_amenities (room_id, amenity_id)
            SELECT new_id, amenity_ids[1 + (item.seq * 5 + n) % cardinality(amenity_ids)]
            FROM generate_series(0, LEAST(3 + (item.seq - 1) % 4, cardinality(amenity_ids)) - 1) AS g(n);
            added := added + 1;
        END IF;
    END LOOP;
    RAISE NOTICE 'Đã thêm % phòng mẫu Hà Nội.', added;
END;
$seed_hanoi_50$;
