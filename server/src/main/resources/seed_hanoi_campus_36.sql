-- Bộ phòng mẫu HNC36 cho duy nhất tài khoản test Hà Nội. Chạy nguyên khối.
-- Vị trí minh họa quanh mốc trường trong client/src/utils/vietnamGeocoder.ts.
-- Không đặt số nhà thật, không đăng tin. Chạy lại không sửa bản ghi đã có.
DO $campus$
DECLARE
  owner_id bigint;
  new_id bigint;
  item record;
  photos text[] := ARRAY[
    '1484154218962-a197022b5858', -- 1
    '1493809842364-78817add7ffb', -- 2
    '1502672260266-1c1ef2d93688', -- 3
    '1505691938895-1758d7feb511', -- 4
    '1513694203232-719a280e022f', -- 5
    '1522708323590-d24dbb6b0267', -- 6
    '1522771739844-6a9f6d5f14af', -- 7
    '1554995207-c18c203602cb', -- 8
    '1555854877-bab0e564b8d5', -- 9
    '1560448204-603b3fc33ddc', -- 10
    '1586023492125-27b2c045efd7', -- 11
    '1595526114035-0d45ed16cfbf', -- 12
    '1598928506311-c55ded91a20c', -- 13
    '1600210491369-e753d80a41f3', -- 14
    '1600210492486-724fe5c67fb0', -- 15
    '1600566753086-00f18fb6b3ea', -- 16
    '1600607687644-c7171b42498f', -- 17
    '1600607687939-ce8a6c25118c', -- 18
    '1615874959474-d609969a20ed', -- 19
    '1616486029423-aaa4789e8c9a', -- 20
    '1616486338812-3dadae4b4ace' -- 21
  ];
  prefix constant text := 'https://images.unsplash.com/photo-';
  suffix constant text := '?auto=format&fit=crop&w=1000&q=80';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('trozi.hnc36'));
  SELECT id INTO STRICT owner_id FROM users
  WHERE email='chutro.hanoi@gmail.com' AND role='LANDLORD' AND full_name='Nguyễn Văn Hùng'
  FOR SHARE;

  FOR item IN SELECT * FROM (VALUES
    (1, 'Trường Đại học Thương mại (TMU)', 'Phòng đơn 16 m² gần ĐH Thương mại', 'Khu vực Hồ Tùng Mậu, Mai Dịch, Cầu Giấy, Hà Nội', 21.040100, 105.774800, 'SINGLE', 2400000, 16, 1, 2, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 7, 5),
    (2, 'Trường Đại học Thương mại (TMU)', 'Studio có bếp 29 m² gần ĐH Thương mại', 'Khu vực Hồ Tùng Mậu, Mai Dịch, Cầu Giấy, Hà Nội', 21.034719, 105.777164, 'STUDIO', 3950000, 29, 2, 5, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 3, 1),
    (3, 'Đại học Quốc gia Hà Nội (VNU)', 'Phòng đơn 18 m² gần ĐH Quốc gia Hà Nội', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.037167, 105.778416, 'SINGLE', 2550000, 18, 1, 3, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 12, 11),
    (4, 'Đại học Quốc gia Hà Nội (VNU)', 'Căn hộ mini 37 m² gần ĐH Quốc gia Hà Nội', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.039781, 105.786489, 'APARTMENT', 4600000, 37, 3, 6, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 6, 14),
    (5, 'Trường Đại học Sư phạm Hà Nội (HNUE)', 'Phòng đơn 20 m² gần ĐH Sư phạm Hà Nội', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.031986, 105.783524, 'SINGLE', 2450000, 20, 1, 4, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 19, 5),
    (6, 'Trường Đại học Sư phạm Hà Nội (HNUE)', 'Phòng đôi 24 m² gần ĐH Sư phạm Hà Nội', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.039863, 105.782998, 'DOUBLE', 3400000, 24, 2, 2, 'Có không gian kê hai bàn học và tủ đồ riêng.', 8, 10),
    (7, 'Học viện Báo chí và Tuyên truyền (AJC)', 'Phòng giường tầng 26 m² gần Học viện Báo chí và Tuyên truyền', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.035691, 105.791880, 'DORM', 1550000, 26, 4, 5, 'Mỗi chỗ có tủ cá nhân, khu giặt phơi dùng chung.', 9, 11),
    (8, 'Học viện Báo chí và Tuyên truyền (AJC)', 'Studio có bếp 30 m² gần Học viện Báo chí và Tuyên truyền', 'Khu vực Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội', 21.034665, 105.784772, 'STUDIO', 3750000, 30, 2, 3, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 20, 21),
    (9, 'Đại học Bách khoa Hà Nội (HUST)', 'Phòng đơn 19 m² gần ĐH Bách khoa Hà Nội', 'Khu vực Đại Cồ Việt, Bách Khoa, Hai Bà Trưng, Hà Nội', 21.009602, 105.844982, 'SINGLE', 2600000, 19, 1, 6, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 7, 4),
    (10, 'Đại học Bách khoa Hà Nội (HUST)', 'Căn hộ mini 37 m² gần ĐH Bách khoa Hà Nội', 'Khu vực Đại Cồ Việt, Bách Khoa, Hai Bà Trưng, Hà Nội', 20.999823, 105.845435, 'APARTMENT', 4650000, 37, 3, 4, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 2, 1),
    (11, 'Trường Đại học Kinh tế Quốc dân (NEU)', 'Phòng đơn 16 m² gần ĐH Kinh tế Quốc dân', 'Khu vực Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội', 21.001388, 105.839964, 'SINGLE', 2500000, 16, 1, 2, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 12, 5),
    (12, 'Trường Đại học Kinh tế Quốc dân (NEU)', 'Phòng đôi 26 m² gần ĐH Kinh tế Quốc dân', 'Khu vực Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội', 21.001246, 105.845840, 'DOUBLE', 3450000, 26, 2, 5, 'Có không gian kê hai bàn học và tủ đồ riêng.', 6, 15),
    (13, 'Trường Đại học Xây dựng Hà Nội (HUCE)', 'Phòng đơn 18 m² gần ĐH Xây dựng Hà Nội', 'Khu vực Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội', 20.999667, 105.839992, 'SINGLE', 2400000, 18, 1, 3, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 19, 3),
    (14, 'Trường Đại học Xây dựng Hà Nội (HUCE)', 'Studio có bếp 31 m² gần ĐH Xây dựng Hà Nội', 'Khu vực Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội', 21.008086, 105.841050, 'STUDIO', 3950000, 31, 2, 6, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 18, 14),
    (15, 'Trường Đại học Ngoại thương (FTU Hà Nội)', 'Phòng đơn 20 m² gần ĐH Ngoại thương', 'Khu vực Chùa Láng, Láng Thượng, Đống Đa, Hà Nội', 21.019877, 105.809979, 'SINGLE', 2900000, 20, 1, 4, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 17, 11),
    (16, 'Trường Đại học Ngoại thương (FTU Hà Nội)', 'Căn hộ mini 37 m² gần ĐH Ngoại thương', 'Khu vực Chùa Láng, Láng Thượng, Đống Đa, Hà Nội', 21.022742, 105.802623, 'APARTMENT', 4950000, 37, 3, 2, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 20, 8),
    (17, 'Trường Đại học Luật Hà Nội (HLU)', 'Phòng đơn 17 m² gần ĐH Luật Hà Nội', 'Khu vực Nguyễn Chí Thanh, Láng Hạ, Đống Đa, Hà Nội', 21.021575, 105.811357, 'SINGLE', 3050000, 17, 1, 5, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 7, 14),
    (18, 'Trường Đại học Luật Hà Nội (HLU)', 'Phòng đôi 24 m² gần ĐH Luật Hà Nội', 'Khu vực Nguyễn Chí Thanh, Láng Hạ, Đống Đa, Hà Nội', 21.014703, 105.809271, 'DOUBLE', 4000000, 24, 2, 3, 'Có không gian kê hai bàn học và tủ đồ riêng.', 15, 1),
    (19, 'Học viện Ngân hàng (BA)', 'Phòng đơn 19 m² gần Học viện Ngân hàng', 'Khu vực Chùa Bộc, Quang Trung, Đống Đa, Hà Nội', 21.011976, 105.825146, 'SINGLE', 2650000, 19, 1, 6, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 12, 4),
    (20, 'Học viện Ngân hàng (BA)', 'Studio có bếp 32 m² gần Học viện Ngân hàng', 'Khu vực Chùa Bộc, Quang Trung, Đống Đa, Hà Nội', 21.008237, 105.834194, 'STUDIO', 4200000, 32, 2, 4, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 3, 10),
    (21, 'Trường Đại học Công nghiệp Hà Nội (HaUI)', 'Phòng giường tầng 26 m² gần ĐH Công nghiệp Hà Nội', 'Khu vực Cầu Diễn, Minh Khai, Bắc Từ Liêm, Hà Nội', 21.051908, 105.732949, 'DORM', 1050000, 26, 4, 2, 'Mỗi chỗ có tủ cá nhân, khu giặt phơi dùng chung.', 9, 5),
    (22, 'Trường Đại học Công nghiệp Hà Nội (HaUI)', 'Căn hộ mini 37 m² gần ĐH Công nghiệp Hà Nội', 'Khu vực Cầu Diễn, Minh Khai, Bắc Từ Liêm, Hà Nội', 21.057168, 105.735569, 'APARTMENT', 3750000, 37, 3, 5, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 8, 1),
    (23, 'Học viện Tài chính (AOF)', 'Phòng đơn 18 m² gần Học viện Tài chính', 'Khu vực Lê Văn Hiến, Đức Thắng, Bắc Từ Liêm, Hà Nội', 21.073750, 105.776896, 'SINGLE', 1900000, 18, 1, 3, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 19, 11),
    (24, 'Học viện Tài chính (AOF)', 'Phòng đôi 26 m² gần Học viện Tài chính', 'Khu vực Lê Văn Hiến, Đức Thắng, Bắc Từ Liêm, Hà Nội', 21.078280, 105.769720, 'DOUBLE', 2850000, 26, 2, 6, 'Có không gian kê hai bàn học và tủ đồ riêng.', 6, 21),
    (25, 'Trường Đại học Mỏ - Địa chất (HUMG)', 'Phòng đơn 20 m² gần ĐH Mỏ - Địa chất', 'Khu vực Phố Viên, Đức Thắng, Bắc Từ Liêm, Hà Nội', 21.074880, 105.778761, 'SINGLE', 1800000, 20, 1, 4, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 7, 2),
    (26, 'Trường Đại học Mỏ - Địa chất (HUMG)', 'Studio có bếp 28 m² gần ĐH Mỏ - Địa chất', 'Khu vực Phố Viên, Đức Thắng, Bắc Từ Liêm, Hà Nội', 21.069433, 105.773047, 'STUDIO', 3350000, 28, 2, 2, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 14, 1),
    (27, 'Học viện Công nghệ Bưu chính Viễn thông (PTIT)', 'Phòng đơn 17 m² gần Học viện Bưu chính Viễn thông', 'Khu vực Nguyễn Trãi, Mộ Lao, Hà Đông, Hà Nội', 20.983779, 105.786435, 'SINGLE', 2150000, 17, 1, 5, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 12, 13),
    (28, 'Học viện Công nghệ Bưu chính Viễn thông (PTIT)', 'Căn hộ mini 37 m² gần Học viện Bưu chính Viễn thông', 'Khu vực Nguyễn Trãi, Mộ Lao, Hà Đông, Hà Nội', 20.978975, 105.791773, 'APARTMENT', 4200000, 37, 3, 3, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 20, 15),
    (29, 'Trường Đại học Kiến trúc Hà Nội (HAU)', 'Phòng giường tầng 26 m² gần ĐH Kiến trúc Hà Nội', 'Khu vực Nguyễn Trãi, Văn Quán, Hà Đông, Hà Nội', 20.979146, 105.785087, 'DORM', 1300000, 26, 4, 6, 'Mỗi chỗ có tủ cá nhân, khu giặt phơi dùng chung.', 9, 4),
    (30, 'Trường Đại học Kiến trúc Hà Nội (HAU)', 'Phòng đôi 24 m² gần ĐH Kiến trúc Hà Nội', 'Khu vực Nguyễn Trãi, Văn Quán, Hà Đông, Hà Nội', 20.985754, 105.792311, 'DOUBLE', 2900000, 24, 2, 4, 'Có không gian kê hai bàn học và tủ đồ riêng.', 10, 1),
    (31, 'Trường Đại học Hà Nội (HANU)', 'Phòng đơn 16 m² gần ĐH Hà Nội', 'Khu vực Nguyễn Trãi, Trung Văn, Nam Từ Liêm, Hà Nội', 20.986192, 105.795111, 'SINGLE', 2350000, 16, 1, 2, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 19, 15),
    (32, 'Trường Đại học Hà Nội (HANU)', 'Studio có bếp 29 m² gần ĐH Hà Nội', 'Khu vực Nguyễn Trãi, Trung Văn, Nam Từ Liêm, Hà Nội', 20.990796, 105.791458, 'STUDIO', 3900000, 29, 2, 5, 'Bếp nhỏ tách khỏi góc ngủ, có tủ lạnh và chỗ đặt bàn ăn.', 3, 16),
    (33, 'Trường Đại học Giao thông Vận tải (UTC)', 'Phòng đơn 18 m² gần ĐH Giao thông Vận tải', 'Khu vực Cầu Giấy, Láng Thượng, Đống Đa, Hà Nội', 21.028807, 105.807540, 'SINGLE', 2700000, 18, 1, 3, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 7, 11),
    (34, 'Trường Đại học Giao thông Vận tải (UTC)', 'Căn hộ mini 37 m² gần ĐH Giao thông Vận tải', 'Khu vực Cầu Giấy, Láng Thượng, Đống Đa, Hà Nội', 21.024230, 105.800395, 'APARTMENT', 4750000, 37, 3, 6, 'Góc tiếp khách riêng, có bếp và khu giặt phơi.', 8, 18),
    (35, 'Trường Đại học Phenikaa', 'Phòng đơn 20 m² gần ĐH Phenikaa', 'Khu vực Nguyễn Trác, Yên Nghĩa, Hà Đông, Hà Nội', 20.967681, 105.747345, 'SINGLE', 1850000, 20, 1, 4, 'Có bàn học cạnh cửa sổ và tủ đựng đồ.', 12, 14),
    (36, 'Trường Đại học Phenikaa', 'Phòng đôi 26 m² gần ĐH Phenikaa', 'Khu vực Nguyễn Trác, Yên Nghĩa, Hà Đông, Hà Nội', 20.960196, 105.749853, 'DOUBLE', 2800000, 26, 2, 2, 'Có không gian kê hai bàn học và tủ đồ riêng.', 6, 1)
  ) AS data(seq, campus_name, title, address, lat, lng, kind, price, area, capacity, floor_no, details, cover, extra)
  LOOP
    INSERT INTO rooms (landlord_id, room_number, room_name, address, latitude, longitude, room_type,
      status, sample_listing, price, deposit_amount, area, max_capacity, floor_number, electricity_price, water_price,
      internet_price, cleaning_fee, parking_fee, description, created_at, updated_at)
    SELECT owner_id, 'HNC36-' || lpad(item.seq::text, 2, '0'), '[Mẫu] ' || item.title,
      item.address, item.lat, item.lng, item.kind, 'DRAFT', true, item.price, item.price, item.area,
      item.capacity, item.floor_no, 3500, 80000, 0, 30000, 80000,
      format('Phòng mẫu gần %s. %s Tầng %s, tối đa %s người. Giá %s chưa gồm điện, nước, vệ sinh và gửi xe. Vị trí và ảnh Unsplash chỉ để minh họa. Không nhận cọc.',
        item.campus_name, item.details, item.floor_no, item.capacity,
        CASE WHEN item.kind='DORM' THEN 'theo giường' ELSE 'theo phòng' END), now(), now()
    WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE room_number='HNC36-' || lpad(item.seq::text, 2, '0'))
    RETURNING id INTO new_id;
    IF NOT FOUND THEN CONTINUE; END IF;

    INSERT INTO room_images (room_id, image_url, is_cover) VALUES
      (new_id, prefix || photos[item.cover] || suffix, true),
      (new_id, prefix || photos[item.extra] || suffix, false);
    INSERT INTO room_amenities (room_id, amenity_id)
    SELECT new_id, id FROM amenities
    WHERE amenity_name IN ('Wifi miễn phí', 'Bình nóng lạnh', 'Chỗ để xe', 'Máy giặt')
       OR (item.kind <> 'DORM' AND amenity_name='Điều hòa')
       OR (item.kind IN ('APARTMENT','STUDIO') AND amenity_name='Tủ lạnh');
  END LOOP;

  IF (SELECT count(*) FROM rooms r WHERE r.room_number LIKE 'HNC36-%'
      AND r.landlord_id=owner_id AND r.status='DRAFT'
      AND (SELECT count(*)=2 AND count(DISTINCT image_url)=2 AND count(*) FILTER (WHERE is_cover)=1
           FROM room_images WHERE room_id=r.id)
      AND (SELECT count(*) FROM room_amenities WHERE room_id=r.id)>=4) <> 36 THEN
    RAISE EXCEPTION 'Kiểm tra phòng mẫu HNC36 không đạt';
  END IF;
END;
$campus$;
