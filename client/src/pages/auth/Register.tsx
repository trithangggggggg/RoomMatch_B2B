import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Home, ArrowLeft } from 'lucide-react';

export const Register: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: '580px' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Quay lại trang chủ
        </Link>
        <div className="auth-header">
          <h2>Đăng Ký Tài Khoản</h2>
          <p>Chào mừng bạn! Vui lòng chọn loại tài khoản để bắt đầu tham gia RoomMatch</p>
        </div>

        <div className="role-selection-grid">
          {/* Tenant option */}
          <div className="role-card" onClick={() => navigate('/register/tenant')}>
            <div className="role-card-icon">
              <User size={32} />
            </div>
            <h3>Người Tìm Thuê</h3>
            <p>
              Tìm kiếm phòng trọ nhanh chóng, lưu phòng yêu thích và gửi yêu cầu đặt lịch hẹn xem phòng trực tiếp.
            </p>
          </div>

          {/* Landlord option */}
          <div className="role-card" onClick={() => navigate('/register/landlord')}>
            <div className="role-card-icon">
              <Home size={32} />
            </div>
            <h3>Chủ Cho Thuê</h3>
            <p>
              Đăng tin cho thuê phòng trọ, quản lý danh sách phòng trống và tiếp nhận các lịch hẹn xem phòng từ khách thuê.
            </p>
          </div>
        </div>

        <div className="auth-footer" style={{ marginTop: '2rem' }}>
          Đã có tài khoản? <Link to="/login"><strong>Đăng nhập ngay</strong></Link>
        </div>
      </div>
    </div>
  );
};
