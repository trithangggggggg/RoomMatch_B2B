import { ChevronRight, House, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';

export function Register() {
  return (
    <AuthLayout
      title="Tạo tài khoản"
      subtitle="Bạn muốn dùng Trozi để làm gì?"
      footer={<span>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></span>}
    >
      <div className="account-roles">
        <Link to="/register/tenant">
          <Search size={22} aria-hidden />
          <span><strong>Tìm phòng trọ</strong>Lưu phòng yêu thích và đặt lịch xem phòng.</span>
          <ChevronRight size={19} aria-hidden />
        </Link>
        <Link to="/register/landlord">
          <House size={22} aria-hidden />
          <span><strong>Cho thuê phòng</strong>Đăng tin, quản lý phòng và lịch hẹn với người thuê.</span>
          <ChevronRight size={19} aria-hidden />
        </Link>
      </div>
    </AuthLayout>
  );
}
