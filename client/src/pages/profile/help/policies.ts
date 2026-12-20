export interface Chapter {
  id: string;
  title: string;
  summary: string;
  clauses: [heading: string, text: string][];
}

export const chapters = [
  {
    id: 'pham-vi', title: 'Phạm vi và trách nhiệm',
    summary: 'Trozi kết nối người thuê với chủ trọ, ghi nhận lịch hẹn, hợp đồng và những giao dịch được thực hiện qua sàn.',
    clauses: [
      ['Cách đọc chính sách', 'Tài liệu này giải thích cách Trozi xử lý từng bước trong quá trình tìm và cho thuê phòng. Các ví dụ dùng số liệu minh họa. Khi kiểm tra một giao dịch cụ thể, hãy mở đúng lịch hẹn, hợp đồng và hóa đơn để đối chiếu số tiền, thời hạn và bên nhận.'],
      ['Người thuê', 'Cung cấp thông tin liên hệ chính xác, chọn thời gian xem phù hợp và kiểm tra phòng trước khi xác nhận. Chỉ đánh dấu đã nhận phòng, đã chuyển khoản hoặc đồng ý thanh lý sau khi sự việc tương ứng thực sự diễn ra.'],
      ['Chủ trọ', 'Đảm bảo có quyền cho thuê, mô tả đúng phòng còn trống và công khai các chi phí. Khi điều kiện thay đổi, hãy cập nhật tin và thông báo cho người đang hẹn xem trước khi đề nghị họ tiếp tục giao dịch.'],
      ['Vai trò của quản trị viên', 'Quản trị viên đối chiếu dữ liệu trên sàn với thông tin các bên cung cấp, xử lý báo cáo và ghi nhận kết quả trong phạm vi chức năng được cấp. Việc một tin được hiển thị hoặc một hồ sơ được xác minh không bảo đảm mọi chi tiết của căn phòng đều chính xác.'],
    ],
  },
  {
    id: 'tai-khoan', title: 'Tài khoản và quyền truy cập',
    summary: 'Mỗi người chịu trách nhiệm về thông tin hồ sơ và các xác nhận thực hiện từ tài khoản của mình.',
    clauses: [
      ['Đăng ký trực tiếp', 'Nhập họ tên, địa chỉ email có thể truy cập, số điện thoại và mật khẩu. Sau khi nhận thư, nhập mã tại bước xác minh đăng ký. Tài khoản đang chờ xác minh chưa thể đăng nhập bằng mật khẩu. Nếu nhập sai email, quay lại sửa trước khi yêu cầu mã khác.'],
      ['Đăng nhập', 'Người thuê đã xác minh có thể dùng email hoặc số điện thoại và mật khẩu, kể cả trên trình duyệt mới. Chủ trọ vừa xác minh đăng ký được ghi nhớ trên trình duyệt đó. Quản trị viên cần xác minh khi đăng nhập bằng mật khẩu.'],
      ['Trình duyệt tin cậy', 'Trozi ghi nhớ trình duyệt của chủ trọ bằng cookie có thời hạn tối đa 30 ngày. Khi xóa cookie, dùng cửa sổ riêng tư, đổi trình duyệt hoặc thay đổi thông tin bảo mật, bạn có thể cần xác minh lại. Hãy đăng xuất khi dùng xong máy dùng chung.'],
      ['Thay đổi vai trò', 'Dùng chức năng chuyển vai trò trong hồ sơ nếu tài khoản đủ điều kiện. Kiểm tra các công việc đang xử lý trước khi chuyển. Nếu mục bạn cần biến mất, kiểm tra vai trò hiện tại và trạng thái hồ sơ thay vì tạo tài khoản khác để tiếp tục cùng giao dịch.'],
      ['Tài khoản bị hạn chế', 'Đọc thông báo đi kèm để biết hành động nào bị giới hạn. Khi cần xem xét lại, gửi mã tin hoặc giao dịch liên quan, thời điểm và thông báo lỗi qua kênh hỗ trợ. Gửi lại mã OTP không làm thay đổi trạng thái khóa.'],
    ],
  },
  {
    id: 'bao-mat', title: 'Mật khẩu và mã xác minh OTP',
    summary: 'Mỗi mã chỉ dành cho một thao tác. Không đọc mã cho người gọi điện hoặc gửi mã qua tin nhắn.',
    clauses: [
      ['Thời hạn và số lần thử', 'Mã gồm 6 chữ số, có hiệu lực 5 phút. Có thể yêu cầu gửi lại sau 60 giây, tối đa 5 lần gửi trong một khoảng 15 phút cho cùng mục đích. Nhập sai 5 lần làm mã mất hiệu lực. Nhập sai không kéo dài thời hạn ban đầu.'],
      ['Khi có nhiều thư', 'Kiểm tra đúng địa chỉ nhận và tiêu đề thao tác. Chỉ dùng mã mới nhất đã phát cho yêu cầu đó, giữ cả số 0 ở đầu. Mã đã dùng không thể sử dụng lại. Mã đăng ký không dùng để đặt lại mật khẩu, đổi email hoặc đổi tài khoản nhận tiền.'],
      ['Quên mật khẩu', 'Chọn Quên mật khẩu trên trang đăng nhập. Nhập email, kiểm tra cả thư rác và nhập mã cùng mật khẩu mới. Thông báo tiếp nhận yêu cầu được trình bày giống nhau để tránh tiết lộ địa chỉ nào đã đăng ký. Khi hoàn tất, đăng nhập lại với mật khẩu mới.'],
      ['Đổi email', 'Với tài khoản đăng ký trực tiếp, nhập mật khẩu hiện tại và xác minh hộp thư cũ trước khi xác minh địa chỉ mới. Hai bước dùng hai mã riêng. Nếu không còn truy cập được hộp thư cũ, liên hệ hỗ trợ và tránh gửi giấy tờ tùy thân trong tin nhắn công khai.'],
      ['Thư bất thường', 'Nếu không yêu cầu thao tác, không nhập hoặc chuyển tiếp mã. Mở Trozi bằng địa chỉ bạn thường dùng, kiểm tra hồ sơ và thông tin nhận tiền. Nếu nghi có người biết mật khẩu, đổi mật khẩu và báo hỗ trợ kèm thời điểm nhận thư.'],
    ],
  },
  {
    id: 'danh-tinh', title: 'Xác minh danh tính và dữ liệu cá nhân',
    summary: 'Thông tin xác minh, hồ sơ hiển thị và chứng cứ khiếu nại phục vụ các mục đích khác nhau.',
    clauses: [
      ['Hồ sơ xác minh', 'Chủ trọ cần hoàn tất xác minh danh tính trước khi đăng tin. Vào Cài đặt, chọn Xác minh (eKYC), kiểm tra dữ liệu và tải ảnh đúng mặt giấy tờ theo yêu cầu. Ảnh cần rõ, đủ góc, thông tin đọc được và khớp với người gửi.'],
      ['Chờ xét hoặc bị từ chối', 'Kiểm tra trạng thái trong mục xác minh. Khi hồ sơ cần bổ sung, đọc lý do, sửa đúng trường hoặc ảnh có vấn đề rồi gửi lại. Không thay giấy tờ của mình bằng giấy tờ của người khác để vượt qua bước kiểm tra.'],
      ['Thông tin hiển thị', 'Tên, ảnh đại diện và đánh giá có thể xuất hiện trên màn hình người khác. Không dùng ảnh giấy tờ, số tài khoản hay địa chỉ riêng làm ảnh đại diện. Khi chia sẻ ảnh chụp màn hình, che thông tin của người không liên quan.'],
      ['Liên hệ và địa chỉ', 'Tin công khai có thể chỉ hiển thị khu vực và ẩn liên hệ trực tiếp. Với lịch mới, chủ trọ duyệt lịch là hai bên xem được thông tin liên hệ. Chỉ sử dụng thông tin được mở để trao đổi về việc xem và thuê phòng, tránh phát tán sang nhóm công khai.'],
      ['Yêu cầu chỉnh sửa dữ liệu', 'Thông tin cho phép chỉnh sửa trực tiếp nằm trong hồ sơ. Với dữ liệu đã gắn với xác minh hoặc giao dịch, gửi yêu cầu qua kênh hỗ trợ, nêu trường cần kiểm tra và lý do. Không gửi mật khẩu, OTP hoặc toàn bộ sao kê để chứng minh quyền sở hữu.'],
    ],
  },
  {
    id: 'tin-dang', title: 'Đăng phòng và chất lượng tin',
    summary: 'Tin đăng cần phản ánh đúng căn phòng, giá thuê, chi phí và tình trạng có thể cho thuê.',
    clauses: [
      ['Thông tin bắt buộc', 'Tên và địa chỉ phải có nội dung, tối đa 255 ký tự mỗi trường. Diện tích tính theo mét vuông và giá thuê theo tháng phải lớn hơn 0. Sức chứa, nếu có, là số nguyên dương. Tầng là số nguyên, số phòng có thể chứa chữ hoặc số 0 ở đầu.'],
      ['Chi phí và tiện ích', 'Tiền cọc, điện, nước, mạng, vệ sinh và gửi xe không nhận giá trị âm. Điền 0 khi xác định miễn phí. Trường bỏ trống cần được làm rõ trước khi ký. Nêu đơn vị tính và chỉ chọn tiện ích có sẵn tại phòng hoặc khu nhà.'],
      ['Vị trí và nội dung', 'Ghim đúng vị trí trên bản đồ, kiểm tra lại sau khi chọn gợi ý địa chỉ. Không chèn số điện thoại, liên kết liên hệ hoặc lời mời giao dịch ngoài sàn vào tên phòng, địa chỉ hay mô tả. Sửa trường được đánh dấu trước khi gửi lại.'],
      ['Ảnh và video', 'Tối đa 10 tệp cho một phòng, tính cả tệp đã có. Ảnh JPEG, PNG, WebP hoặc GIF tối đa 10 MB mỗi tệp. Video MP4 hoặc WebM tối đa 50 MB mỗi tệp. Dùng hình ảnh có quyền sử dụng và tránh để lộ người ở hiện tại, giấy tờ hoặc biển số.'],
      ['Đăng tin và lưu nháp', 'Chủ trọ đủ điều kiện chọn Đăng công khai để tin xuất hiện ngay sau khi tải tệp thành công, không cần chờ duyệt từng tin. Chọn Lưu nháp nếu chưa muốn công khai. Khi tệp tải lỗi, thử lại trên bản nháp đã lưu. Sàn có thể ẩn tin vi phạm sau khi đăng. Khi được gỡ hạn chế, chủ trọ kiểm tra thông tin và tự bật hiển thị lại. Không sửa giá trên phòng có hợp đồng hiệu lực để thay thế thỏa thuận đã ký.'],
    ],
  },
  {
    id: 'lich-hen', title: 'Xem miễn phí và cọc giữ phòng',
    summary: 'Bạn có thể xem nhiều phòng miễn phí. Chỉ chuyển cọc cho phòng bạn muốn thuê sau khi chủ trọ duyệt giữ phòng.',
    clauses: [
      ['Đặt ngay khi đã chọn được phòng', 'Bạn có thể chọn Đặt ngay trên tin đăng để gửi yêu cầu trực tiếp, bỏ qua lịch xem. Tùy chọn này tính vào giới hạn 5 yêu cầu. Chủ trọ có 24 giờ để duyệt. Bạn có thể hủy trong lúc chờ. Sau khi duyệt, kiểm tra địa chỉ, giá thuê, chi phí, ngày bàn giao và điều kiện hoàn trước khi cọc trong 30 phút. Nếu chưa chắc chắn, hãy hẹn xem miễn phí trước.'],
      ['Ví dụ khi xem ba phòng', 'Bạn hẹn xem A, B và C. Tổng phí xem là 0 đ. A quá xa, B chưa phù hợp, bạn chọn Không phù hợp ở hai lịch này. Nếu thích C, chọn Tôi muốn thuê trên lịch C. Chỉ lịch C mới cần cọc khi chủ trọ duyệt giữ phòng và bạn quyết định tiếp tục.'],
      ['Đặt lịch miễn phí', 'Chọn Hẹn xem phòng, nhập ngày giờ theo giờ Việt Nam và gửi lời nhắn. Mỗi tài khoản có tối đa 5 lịch mới đang chờ duyệt, đã duyệt hoặc chờ đối soát chuyển khoản cùng lúc. Đóng lịch không còn nhu cầu để đặt lịch khác. Mỗi phòng chỉ cần một lịch đang mở.'],
      ['Khi nào được xem địa chỉ và số điện thoại?', 'Chủ trọ cần duyệt trong 24 giờ và trước giờ hẹn. Sau khi duyệt, mở Chi tiết trong Yêu cầu đã gửi để xem địa chỉ, liên hệ và nhắn tin. Chỉ dùng thông tin này cho việc xem và thuê phòng. Nếu chưa được duyệt, đừng đến khi chưa xác nhận lịch.'],
      ['Đổi giờ hoặc hủy', 'Dùng Hủy khi lịch còn chờ. Nếu đã duyệt, chọn Hẹn lại để gửi giờ mới và chờ duyệt lại. Khi không còn nhu cầu, chọn Hủy lịch hoặc Không phù hợp. Xem xong không thuê vẫn miễn phí.'],
      ['Chọn phòng muốn thuê', 'Sau giờ hẹn, chỉ bấm Tôi muốn thuê khi đã xem thực tế và thống nhất giá, phí dịch vụ, cọc hợp đồng, ngày nhận phòng và điều kiện hoàn cọc. Trước khi chủ trọ duyệt giữ phòng, bạn có thể Rút yêu cầu. Lịch xem và yêu cầu muốn thuê đều chưa giữ chỗ.'],
      ['Ai được ưu tiên?', 'Nhiều khách có thể hẹn xem cùng phòng. Chủ trọ chỉ duyệt cho một khách chuyển cọc tại một thời điểm. Khi Sàn xác nhận tiền, tin được tạm ẩn và các lịch còn mở khác của phòng sẽ đóng. Hãy kiểm tra lại lịch trước khi đi xem.'],
      ['Chuyển cọc trong 30 phút', 'Thời hạn tính từ lúc chủ trọ duyệt giữ phòng. Mở Đặt cọc giữ phòng trên đúng lịch, kiểm tra số tiền, tài khoản Sàn và mã LH. Chỉ quét mã còn hạn. Sau khi chuyển, chọn Tôi đã chuyển khoản nếu lịch chưa tự cập nhật. Giữ biên lai đến khi đối soát xong.'],
      ['Hết hạn hoặc chuyển nhầm', 'Nếu chưa chuyển, để mã hết hạn sẽ kết thúc lượt giữ phòng. Không dùng ảnh QR đã lưu. Nếu ngân hàng đã trừ tiền mà lịch hết hạn, sai mã hoặc sai số tiền, đừng chuyển lần hai. Gửi hỗ trợ mã LH, số tiền, thời điểm và biên lai để kiểm tra. Sàn kiểm tra sao kê trước khi xác nhận. Nếu không tìm thấy tiền, quản trị viên có thể đóng lượt giữ phòng và gửi thông báo cho bạn.'],
      ['Trong 24 giờ sau khi xác nhận cọc', 'Hoàn thiện xác minh danh tính, kiểm tra dự thảo và ký nếu đồng ý. Quá 24 giờ chưa ký, Sàn tạm dừng ký để đối soát. Khi hai bên muốn tiếp tục, quản trị viên có thể gia hạn 24 giờ. Hết hạn không tự động làm mất cọc.'],
      ['Hủy sau khi đã cọc', 'Nếu chủ trọ hủy trước khi cọc được trừ vào hóa đơn, Sàn đối soát để hoàn đủ khoản đã nhận. Nếu bạn đổi ý, chọn Đề nghị hoàn cọc trước khi ký và gửi thỏa thuận, biên lai cho hỗ trợ. Sàn xem xét theo thỏa thuận và chứng cứ. Nếu còn dự thảo, cần đóng dự thảo trước khi hoàn. Không xác nhận ký khi đang chờ xử lý.'],
      ['Cọc giữ phòng và cọc hợp đồng', 'Cọc giữ phòng được tính vào phần cọc hợp đồng trên hóa đơn kỳ đầu của đúng phòng và người thuê. Ví dụ, cọc hợp đồng 2.000.000 đ, đã cọc giữ phòng 50.000 đ thì phần cọc còn lại là 1.950.000 đ. Kiểm tra số thực tế trên hóa đơn. Sau khi khấu trừ, xử lý qua hóa đơn hoặc hợp đồng để tránh hoàn hai lần.'],
      ['Lịch tạo theo quy trình cũ', 'Lịch cũ có hướng dẫn cọc xem phòng vẫn theo điều kiện ghi trên lịch đó. Số tiền đã chuyển, đã hoàn hoặc đã khấu trừ được giữ nguyên. Nếu chưa rõ lịch nào áp dụng, gửi mã LH cho hỗ trợ trước khi chuyển.'],
    ],
  },
  {
    id: 'sau-xem', title: 'Phản hồi sau khi xem phòng',
    summary: 'Phản hồi sau xem gắn với một lịch cụ thể và chỉ được gửi một lần. Đây là kênh riêng để xử lý sự việc.',
    clauses: [
      ['Chọn đúng lịch', 'Sau giờ hẹn, mở Yêu cầu đã gửi và chọn Báo cáo vấn đề trên lịch xem miễn phí. Với lịch đã xác nhận cọc, chọn Phản hồi sau xem. Đối chiếu mã phòng, thời gian và chứng cứ trước khi gửi.'],
      ['Phòng đúng mô tả', 'Chọn phương án này khi đang trao đổi hoặc chờ hợp đồng. Hệ thống ghi nhận phản hồi để hai bên tiếp tục. Việc gửi phản hồi không tự ký hợp đồng, không xác nhận nhận phòng và không tự chuyển tiền cho chủ trọ.'],
      ['Sai mô tả hoặc đã hết phòng', 'Báo phòng sai mô tả hoặc đã hết. Với lịch miễn phí, phản hồi được gửi để kiểm tra tin. Chỉ lịch đã cọc mới có khoản tiền cần xem xét hoàn. Quản trị viên xem xét lịch và dữ liệu liên quan. Trạng thái đã đề nghị chỉ cho biết yêu cầu đã được gửi, chưa xác nhận tiền đã về tài khoản.'],
      ['Bị ép giao dịch bên ngoài', 'Chọn mục tương ứng, mô tả thời điểm, nội dung yêu cầu và khoản tiền liên quan. Có thể đính kèm tối đa 3 ảnh, mỗi ảnh tối đa 10 MB. Giữ bản gốc, che thông tin riêng tư không liên quan và tránh gửi ảnh cho người lạ qua đường dẫn bên ngoài.'],
      ['Giải trình của chủ trọ', 'Nếu nhận cảnh báo có quyền kháng nghị, mở đúng sự việc, trình bày trình tự trao đổi và gửi chứng cứ trong biểu mẫu. Chỉ gửi một lần, nên kiểm tra đủ thông tin trước khi xác nhận. Quản trị viên đối chiếu hồ sơ của cả hai bên.'],
    ],
  },
  {
    id: 'hop-dong', title: 'Lập và xác nhận hợp đồng',
    summary: 'Kiểm tra đúng hai bên, phòng, ngày bắt đầu, ngày kết thúc và các nghĩa vụ trước khi xác nhận.',
    clauses: [
      ['Mẫu và tài liệu riêng', 'Chủ trọ có thể tùy chỉnh tiêu đề, bố cục và điều khoản hoặc tải PDF tối đa 8 trang, 5 MB. Trozi lưu bản ảnh của các trang đã xem trước. Chữ ký và thông tin thanh toán nằm trên bản tổng hợp kèm theo. Đối chiếu số tiền và thời hạn giữa các trang trước khi ký. Nếu có khác biệt, yêu cầu chủ trọ lập lại.'],
      ['Ký bằng nét vẽ', 'Nếu chủ trọ đã ký bằng nét vẽ, người thuê cần mở dự thảo, đọc toàn bộ nội dung rồi vẽ chữ ký và xác nhận. Trozi lưu nét vẽ và thời điểm ký trên hợp đồng. Đây là thao tác xác nhận trong tài khoản, không cung cấp chứng thư số. Khi cần sửa, từ chối dự thảo và đề nghị gửi lại.'],
      ['Chuẩn bị hợp đồng', 'Chủ trọ cập nhật ngân hàng nhận tiền và thông tin phòng. Khi lập hợp đồng, chọn đúng người thuê và lịch xem liên quan. Đối chiếu giá thuê, tiền cọc, kỳ trả tiền, dịch vụ đi kèm và các điều kiện bàn giao đã trao đổi.'],
      ['Kiểm tra trước khi ký', 'Người thuê mở hợp đồng chờ xác nhận và đọc toàn bộ nội dung. Nếu ngày nhận phòng, số phòng hoặc chi phí chưa đúng, trao đổi lại và dùng chức năng từ chối khi cần. Không ký trước chỉ để giữ phòng rồi trông chờ việc sửa sau.'],
      ['Điều kiện xác nhận', 'Chỉ người thuê của hợp đồng đang chờ mới có thể xác nhận. Nếu phòng đã có hợp đồng khác hiệu lực hoặc một lịch bị hủy đang chờ hoàn cọc, hệ thống có thể ngăn xác nhận. Kiểm tra trạng thái mới nhất trước khi thử lại.'],
      ['Trong thời gian thuê', 'Giữ bản hợp đồng và biên bản bàn giao. Ghi nhận hiện trạng tài sản, chỉ số điện nước, số chìa khóa và các khoản đã nộp. Khi thay đổi người ở cùng hoặc điều kiện thuê, trao đổi với chủ trọ và kiểm tra thông tin được cập nhật trên hồ sơ tương ứng.'],
    ],
  },
  {
    id: 'ky-dau', title: 'Hóa đơn kỳ đầu, phí sàn và ưu đãi',
    summary: 'Kỳ đầu có thể gồm tiền thuê, cọc hợp đồng còn thiếu và khoản giảm trừ đủ điều kiện.',
    clauses: [
      ['Khoản phải thanh toán', 'Kiểm tra tiền thuê tháng đầu và cọc ghi trên hợp đồng. Phần cọc cần nộp thêm được tính bằng cọc hợp đồng trừ khoản cọc giữ phòng được ghi nhận, tối thiểu bằng 0. Đọc cả dòng ưu đãi và tổng tiền cuối cùng trên hóa đơn.'],
      ['Ví dụ khấu trừ', 'Giả sử tiền thuê tháng đầu là 3.000.000 đ, cọc hợp đồng là 2.000.000 đ và lịch xem đã được ghi nhận 50.000 đ. Phần cọc cần nộp thêm là 1.950.000 đ. Tổng trước ưu đãi là 4.950.000 đ. Đây là ví dụ tính toán, không phải mức cọc chung.'],
      ['Phí của chủ trọ', 'Phí sàn kỳ đầu được tính trên tiền thuê tháng theo thời hạn hợp đồng và biểu phí áp dụng. Phần tháng lẻ từ 15 ngày được tính thêm một tháng khi xác định bậc phí. Chủ trọ đủ ngưỡng uy tín có thể được giảm phí. Đối chiếu số thực nhận với bảng kê của giao dịch.'],
      ['Quà dọn phòng', 'Chương trình phụ thuộc cấu hình và điều kiện của hợp đồng. Khi áp dụng, khoản ưu đãi được thể hiện trong tính toán kỳ đầu. Không tự trừ tiền dựa trên quảng cáo hoặc hóa đơn của người khác. Nếu số liệu chưa khớp, gửi mã hợp đồng và hóa đơn để kiểm tra.'],
      ['Tiền giữ hộ', 'Với kỳ đầu do sàn thu, tiền chờ giải ngân cho chủ trọ và cọc hợp đồng giữ đến khi thanh lý có mục đích khác nhau. Xác nhận đã nhận phòng không đồng nghĩa với đồng ý cho chủ trọ khấu trừ toàn bộ tiền cọc hợp đồng.'],
    ],
  },
  {
    id: 'thanh-toan', title: 'Chuyển khoản và đối soát',
    summary: 'Người nhận, số tiền và nội dung chuyển khoản cần khớp với giao dịch đang mở.',
    clauses: [
      ['Kiểm tra trước khi chuyển', 'Mở đúng hóa đơn hoặc lịch hẹn trong tài khoản của bạn. Đối chiếu tên ngân hàng, số tài khoản, tên người nhận, số tiền và mã tham chiếu. Nếu thông tin trong tin nhắn khác với hướng dẫn trên sàn, dừng thao tác và yêu cầu kiểm tra.'],
      ['Sau khi chuyển', 'Giữ biên lai có mã giao dịch và thời gian chuyển. Nếu màn hình có nút báo đã chuyển, chỉ nhấn sau khi ngân hàng ghi nhận giao dịch. Trạng thái chờ xác nhận cho biết khoản tiền còn cần được đối soát. Tải lại để kiểm tra thay vì chuyển thêm lần nữa.'],
      ['Sai số tiền hoặc nội dung', 'Ghi lại mã hóa đơn, số tiền thực tế, thời điểm và mã giao dịch ngân hàng. Gửi thông tin qua kênh hỗ trợ, che số dư và các giao dịch không liên quan. Tránh tự chuyển bù, hủy hoặc tạo hóa đơn khác khi chưa rõ cách xử lý khoản đầu tiên.'],
      ['Hóa đơn định kỳ', 'Đối chiếu kỳ tính tiền, ngày đến hạn, chỉ số đầu và cuối kỳ, đơn giá và các khoản phát sinh. Người nhận kỳ này có thể khác kỳ đầu. Nếu có sai lệch, yêu cầu chủ trọ giải thích từng dòng và giữ lại ảnh chỉ số hoặc thỏa thuận liên quan.'],
      ['Thay đổi ngân hàng', 'Chủ trọ vào hồ sơ, chọn tài khoản ngân hàng và kiểm tra đủ ba thông tin gồm ngân hàng, số tài khoản, tên chủ tài khoản. Mã xác minh gắn với dữ liệu vừa nhập. Nếu sửa thông tin, cần xác minh lại yêu cầu mới. Kiểm tra riêng các hóa đơn đã lập trước đó.'],
    ],
  },
  {
    id: 'nhan-phong', title: 'Nhận phòng và yêu cầu giữ tiền',
    summary: 'Đối với kỳ đầu do sàn thu, hãy kiểm tra phòng và thời điểm mở khóa ghi trên hóa đơn trước khi xác nhận.',
    clauses: [
      ['Cách tính thời hạn', 'Khi hóa đơn đủ điều kiện chờ nhận phòng, mốc tự mở khóa được tính từ 00 giờ ngày bắt đầu hợp đồng theo giờ Việt Nam cộng 48 giờ. Mốc này không tính từ lúc bạn chuyển tiền hay lúc thực tế nhận chìa khóa. Hãy xem thời điểm cụ thể trên hóa đơn.'],
      ['Ví dụ về thời hạn', 'Nếu hợp đồng bắt đầu ngày 10 tháng 6, mốc 48 giờ là 00 giờ ngày 12 tháng 6. Nếu cần đề nghị giữ tiền, gửi khiếu nại thành công trước mốc đó và trước khi xác nhận nhận phòng. Việc soạn nháp hoặc nhắn tin cho chủ trọ chưa tạo khiếu nại.'],
      ['Xác nhận nhận phòng', 'Kiểm tra đúng phòng, chìa khóa, thiết bị và hiện trạng trước khi nhấn xác nhận. Thao tác này mở khóa giải ngân sớm. Sau khi mở khóa, chức năng giữ tiền của bước này không còn khả dụng. Đủ điều kiện giải ngân và đã chuyển tiền là hai trạng thái khác nhau.'],
      ['Gửi khiếu nại', 'Nếu chưa nhận được phòng hoặc có sai khác, mở Hóa đơn, chọn Khiếu nại / Giữ tiền cọc khi còn khả dụng. Mô tả vấn đề, thời điểm và điều đã thỏa thuận. Kiểm tra trạng thái tranh chấp sau khi gửi. Báo cáo tin đăng không tự giữ khoản tiền này.'],
      ['Khi sàn tiếp nhận', 'Quy trình đặt mốc xử lý 72 giờ kể từ khi ghi nhận tranh chấp. Kết quả có thể là hoàn toàn bộ, hoàn một phần hoặc giải ngân cho chủ trọ tùy kết quả đối chiếu. Mốc xử lý không bảo đảm thời điểm tiền về ngân hàng. Nếu đã quá hạn hoặc nút bị ẩn, liên hệ hỗ trợ kèm mã hóa đơn.'],
    ],
  },
  {
    id: 'thanh-ly', title: 'Kết thúc thuê và thanh lý cọc',
    summary: 'Phân biệt ngày kết thúc hợp đồng, đề xuất khấu trừ và thời điểm nhận lại tiền.',
    clauses: [
      ['Trước khi trả phòng', 'Hai bên cùng kiểm tra tài sản, chỉ số điện nước, chìa khóa, chi phí còn thiếu và các khoản đã thanh toán. Đối chiếu với tình trạng lúc nhận phòng. Ghi ngày bàn giao, nội dung còn bất đồng và lưu ảnh có liên quan.'],
      ['Đề xuất khấu trừ', 'Chủ trọ cần nêu rõ từng khoản đề nghị trừ, số tiền và căn cứ. Người thuê mở đúng hợp đồng để so sánh đề xuất với cọc ban đầu và các chi phí đã thanh toán. Không xác nhận nếu một khoản bị tính hai lần hoặc chưa có giải thích.'],
      ['Đồng ý hay khiếu nại', 'Nếu đồng ý với phương án, dùng chức năng xác nhận hoàn cọc trong hợp đồng. Nếu không đồng ý, chọn Khiếu nại tại đề xuất thanh lý và ghi rõ khoản nào cần xem lại, số tiền, ngày và chứng cứ liên quan. Đây là luồng khác với giữ tiền kỳ đầu khi nhận phòng.'],
      ['Theo dõi kết quả', 'Kiểm tra thông báo, trạng thái hợp đồng và biến động tài khoản. Khi số nhận thực tế khác kết quả đã ghi nhận, liên hệ hỗ trợ bằng mã hợp đồng, ngày ghi nhận hoàn và phần chênh lệch. Giữ lại biên bản bàn giao đến khi đối chiếu xong.'],
    ],
  },
  {
    id: 'bao-cao', title: 'Báo cáo tin và xử lý vi phạm',
    summary: 'Dùng báo cáo để đề nghị kiểm tra tin đăng. Một báo cáo đang chờ không tự dẫn đến khóa tài khoản.',
    clauses: [
      ['Khi nào nên báo cáo', 'Người thuê có thể báo giá không đúng, ảnh hoặc thông tin sai, phòng đã hết, yêu cầu chuyển tiền bất thường hoặc vấn đề khác. Mở chi tiết tin, chọn Báo cáo vi phạm, chọn lý do và mô tả điều bạn quan sát được. Không tự báo cáo phòng của mình.'],
      ['Nội dung nên gửi', 'Nêu điểm khác nhau giữa tin và thực tế, thời điểm kiểm tra và điều cần làm rõ. Tổng nội dung bao gồm loại lý do tối đa 1.000 ký tự. Tránh đưa số điện thoại, số giấy tờ, mật khẩu hoặc thông tin cá nhân không liên quan vào phần mô tả.'],
      ['Theo dõi báo cáo', 'Trong Yêu cầu đã gửi, mở Báo cáo của tôi để xem mã, thời gian và kết quả. Khi cùng một người gửi lại về cùng phòng trong lúc đang chờ, hệ thống trả về mã hiện có. Giữ mã để tra cứu ngay cả khi tin đã bị ẩn.'],
      ['Quyết định và riêng tư', 'Quản trị viên kiểm tra báo cáo trước khi xác nhận vi phạm hoặc bác báo cáo. Người gửi nhận phản hồi về kết quả. Ghi chú xử lý nội bộ được tách riêng. Thông báo cảnh báo gửi cho chủ trọ không kèm danh tính người báo cáo.'],
      ['Tác động đối với chủ trọ', 'Bác báo cáo không gửi cảnh báo hoặc khóa chủ trọ qua quyết định này. Khi vi phạm được xác nhận, chủ trọ nhận thông báo riêng. Nếu cần khóa tài khoản, quản trị viên phải kiểm tra số tin đang hiển thị và xác nhận riêng trước khi các tin đó bị ẩn.'],
    ],
  },
  {
    id: 'danh-gia', title: 'Đánh giá, trả lời và điểm uy tín',
    summary: 'Đánh giá công khai phản ánh trải nghiệm thuê đã kết thúc. Phản hồi sau xem và khiếu nại có kênh riêng.',
    clauses: [
      ['Điều kiện đánh giá', 'Người thuê của hợp đồng đã chấm dứt hoặc hết hạn có thể đánh giá đúng phòng gắn với hợp đồng. Mỗi hợp đồng chỉ có một đánh giá. Chọn từ 1 đến 5 sao và kiểm tra nội dung trước khi đăng.'],
      ['Cách viết nhận xét', 'Ưu tiên chi tiết giúp người khác ra quyết định như tiếng ồn, tiện ích, mức độ đúng mô tả và cách phối hợp sửa chữa. Tách điều đã quan sát khỏi suy đoán. Không đăng số điện thoại, thông tin giấy tờ, lời đe dọa hoặc nội dung xúc phạm.'],
      ['Chủ trọ trả lời', 'Chỉ chủ trọ của phòng liên quan được trả lời đánh giá. Phản hồi công khai một lần, tối đa 1.000 ký tự. Nêu vấn đề đã kiểm tra, cách khắc phục và cách tiếp tục trao đổi riêng. Người thuê nhận thông báo khi có trả lời.'],
      ['Kiểm duyệt và uy tín', 'Quản trị viên có thể gỡ đánh giá và thông báo cho người thuê. Chủ trọ xem quy tắc cùng lịch sử điểm trong khu vực uy tín. Khi điểm dưới 40, chức năng đăng tin mới tạm dừng để rà soát. Từ 90 điểm, mức phí sàn khi lập hợp đồng mới được giảm 2 điểm phần trăm theo cơ chế hiện tại.'],
    ],
  },
  {
    id: 'ho-tro', title: 'Hỗ trợ, chứng cứ và tra soát',
    summary: 'Chọn đúng nơi gửi và giữ mã tham chiếu để thông tin đến đúng người xử lý.',
    clauses: [
      ['Chọn đúng kênh', 'Thông tin tin đăng sai thuộc mục Báo cáo vi phạm. Vấn đề phát sinh sau cuộc hẹn thuộc Phản hồi sau xem. Yêu cầu giữ tiền kỳ đầu nằm trong Hóa đơn. Bất đồng khấu trừ khi trả phòng nằm trong Hợp đồng. Khi có nhiều vấn đề, ghi rõ mã liên quan trong từng yêu cầu.'],
      ['Chuẩn bị chứng cứ', 'Lưu bản gốc tin nhắn, ảnh, hóa đơn và biên nhận. Bản gửi nên thể hiện thời gian, nội dung thỏa thuận và điểm cần đối chiếu. Không chỉnh sửa làm thay đổi ý nghĩa sự việc. Che thông tin nhạy cảm của bên thứ ba khi không cần cho việc xem xét.'],
      ['Mẫu nội dung', '“Tôi cần kiểm tra hóa đơn số … thuộc hợp đồng số … Tôi đã chuyển … đ lúc … ngày … Trạng thái hiện tại là … Mã giao dịch ngân hàng là … Tôi đề nghị kiểm tra …” Thay dấu ba chấm bằng thông tin thực tế. Không ghi mã đăng nhập hoặc mã OTP.'],
      ['Khi cần xem xét lại', 'Nêu mã hồ sơ cũ, kết quả đã nhận, phần bạn cho rằng chưa chính xác và thông tin bổ sung. Nếu màn hình có nút kháng nghị với thời hạn cụ thể, dùng chức năng đó trước hạn. Gửi email hỗ trợ không tự gia hạn hoặc tạm dừng thời hạn ghi trên giao dịch.'],
      ['Khi có lỗi kỹ thuật', 'Ghi lại thiết bị, trình duyệt, bước vừa thực hiện và thông báo lỗi. Nếu mất mạng sau khi bấm gửi, mở lại lịch sử để kiểm tra trạng thái trước khi thử lại. Với giao dịch tiền, luôn kiểm tra cả lịch sử ngân hàng trước khi thực hiện thêm thao tác.'],
    ],
  },
] as const satisfies readonly Chapter[];

export type ChapterId = typeof chapters[number]['id'];
