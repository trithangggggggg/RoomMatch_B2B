import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export const Footer: React.FC = () => {
  const location = useLocation();
  const isPortal = location.pathname?.startsWith('/admin') || 
                   location.pathname?.startsWith('/landlord') || 
                   location.pathname?.startsWith('/tenant');

  if (isPortal) {
    return null;
  }

  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <h3>🏠 RoomMatch</h3>
          <p>
            Nền tảng kết nối trực tiếp, tin cậy giữa chủ trọ và khách thuê. 
            Tiết kiệm thời gian, tối ưu hóa quy trình quản lý.
          </p>
        </div>
        
        <div className="footer-col">
          <h4>Dịch vụ</h4>
          <ul>
            <li><Link to="/rooms">Tìm phòng trọ</Link></li>
            <li><Link to="/register?role=tenant">Thuê phòng trọ</Link></li>
            <li><Link to="/register?role=landlord">Đăng tin cho thuê</Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Điều khoản</h4>
          <ul>
            <li><span>Chính sách bảo mật</span></li>
            <li><span>Điều khoản sử dụng</span></li>
            <li><span>Giải quyết khiếu nại</span></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Liên hệ</h4>
          <ul>
            <li><span>📧 thangvibecode22@gmail.com</span></li>
            <li><span>📞 0333743206</span></li>
            <li><span>📍 Hà Nội, Việt Nam</span></li>
          </ul>
        </div>
      </div>
      
      <div className="footer-bottom">
        © {new Date().getFullYear()} RoomMatch. Phát triển bởi Nguyễn Trí Thắng. All rights reserved.
      </div>
    </footer>
  );
};
