# RoomMatch B2B

Ứng dụng quản lý phòng trọ, lịch xem, yêu cầu thuê, hợp đồng, hóa đơn và trò chuyện. Frontend dùng React và Vite. Backend dùng Spring Boot, Java 21 và MySQL.

## Chạy trên Windows

Cần Node.js 24, JDK 21 và MySQL. Từ thư mục gốc, tạo file môi trường nếu máy chưa có.

```powershell
if (!(Test-Path server/.env)) { Copy-Item .env.example server/.env }
```

Điền các giá trị thật vào `server/.env`. Tạo database và đặt `DB_URL` cho MySQL trên máy. Chỉ dùng `JPA_DDL_AUTO=update` để tạo bảng cho database phát triển trống. Khi chạy từ IDE, đặt working directory là `server` để Spring đọc đúng file. Nếu máy đã có `.env` ở thư mục gốc, tránh để hai bản lệch nhau.

Mở hai cửa sổ PowerShell từ thư mục gốc.

```powershell
cd server
.\gradlew.bat bootRun
```

```powershell
cd client
npm ci
npm run dev
```

Mặc định frontend dùng http://localhost:5173 và API dùng http://localhost:8080/api. Khi phát triển có thể đặt `VITE_API_URL` trong `client/.env`. Mọi giá trị Vite đều có thể xuất hiện trong trình duyệt. Chỉ dùng cấu hình công khai.

## Kiểm tra trước khi tạo PR

```powershell
npm --prefix client run lint
npm --prefix client run build
Push-Location server
.\gradlew.bat test bootJar
Pop-Location
```

## Thứ tự hoàn thiện đề xuất

| Ưu tiên | Việc cần làm | Tiêu chí hoàn thành |
| --- | --- | --- |
| Trước dữ liệu thật | Xoay khóa từng xuất hiện trong Git, kiểm tra email quản trị khởi tạo và thay cơ chế OAuth truyền JWT qua query string | Không có token trong URL, log hay lịch sử trình duyệt. Tài khoản quản trị do người vận hành kiểm soát |
| Trước dữ liệu thật | Rà soát quyền truy cập hồ sơ eKYC, ảnh giấy tờ, hợp đồng, hóa đơn và chat | Kiểm thử tự động chứng minh người ngoài giao dịch không thể đọc hồ sơ. Tài liệu riêng tư dùng lưu trữ có kiểm soát truy cập |
| Trước dữ liệu thật | Thêm Flyway hoặc Liquibase, sao lưu MySQL và uploads ra ngoài VPS | Dựng được database từ migration, phục hồi thử trên máy khác và biết thời gian phục hồi |
| Trước mở đăng ký | Kiểm thử các luồng đặt lịch, đặt cọc, duyệt thuê, ký hợp đồng và thanh toán | Hai yêu cầu đồng thời không tạo hai hợp đồng cho một phòng hoặc ghi nhận tiền hai lần. Kiểm tra cả hủy và hoàn tiền |
| Trước mở đăng ký | Bổ sung kiểm thử phân quyền theo vai trò, giới hạn gửi OTP và xử lý lỗi SMTP | Có kiểm thử khi nhà cung cấp lỗi, OTP hết hạn và gửi lại. Không thông báo thành công giả |
| Vận hành | Cảnh báo lỗi HTTP 5xx, dung lượng ổ đĩa, bộ nhớ, chứng chỉ TLS và bản sao lưu trễ | Có người nhận cảnh báo và hướng dẫn xử lý, thử cảnh báo trên staging |
| Trải nghiệm | Tách bundle theo route, tải bản đồ và biểu đồ khi cần, thêm kiểm thử giao diện di động | Đo thời gian tải trang tìm phòng trước và sau. Luồng tìm phòng đến gửi yêu cầu chạy được trên điện thoại |

Giữ kiến trúc monolith hiện tại trong giai đoạn này. Ưu tiên kiểm thử các giao dịch và khôi phục dữ liệu trước khi cân nhắc tách dịch vụ.
