import { useHomepageConfig, DEFAULT_HOMEPAGE_CONFIG } from '../../apis/homepageConfig';
import { CalendarDays, FileText, Heart, Mail, MapPin, Phone } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import './Footer.css';

const services = [
  { icon: MapPin, title: 'Tìm theo khu vực', detail: 'Khám phá phòng trên bản đồ' },
  { icon: Heart, title: 'Lưu phòng yêu thích', detail: 'Xem lại các phòng đã chọn' },
  { icon: CalendarDays, title: 'Đặt lịch xem phòng', detail: 'Gửi yêu cầu đến chủ trọ' },
  { icon: FileText, title: 'Theo dõi hợp đồng', detail: 'Tra cứu thông tin thuê phòng' },
];

export function Footer() {
  const { data: { contact } = DEFAULT_HOMEPAGE_CONFIG } = useHomepageConfig();
  const { pathname } = useLocation();
  if (/^\/(admin|tenant|landlord|login|register|forgot-password|oauth2)(\/|$)/.test(pathname)) return null;

  return (
    <footer className="roommatch-footer">
      <div className="footer-services">
        <div className="overview-shell">
          {services.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="footer-service">
              <i aria-hidden="true"><Icon size={21} /></i>
              <div><strong>{title}</strong><small>{detail}</small></div>
            </div>
          ))}
        </div>
      </div>
      <div className="overview-shell footer-directory">
        <div>
          <Link className="footer-wordmark" to="/" aria-label="Trozi">
            <img src="/trozi-logo.png" alt="Trozi" className="trozi-footer-logo" />
          </Link>
          <p>Kết nối người thuê với chủ trọ, từ buổi xem phòng đầu tiên đến khi nhận nhà.</p>
          <address className="footer-contact">
            <a href={'tel:'+contact.hotline.replace(/\s/g,'')}><Phone />{contact.hotline}</a>
            <a href={'mailto:'+contact.email}><Mail />{contact.email}</a>
            {contact.zalo && <a href={'https://zalo.me/'+contact.zalo.replace(/\D/g,'')} target="_blank" rel="noopener noreferrer">Zalo {contact.zalo}</a>}
            <span><MapPin />{contact.address}</span>
          </address>
        </div>
        <nav aria-label="Tìm phòng"><h3>Tìm phòng</h3>
          <Link to="/rooms">Tất cả phòng</Link>
          <Link to="/rooms?search=Cầu+Giấy">Phòng tại Cầu Giấy</Link>
          <Link to="/rooms?priceMax=3000000">Phòng dưới 3 triệu</Link>
        </nav>
        <nav aria-label="Dành cho người thuê"><h3>Dành cho người thuê</h3>
          <Link to="/tenant/favorites">Phòng yêu thích</Link>
          <Link to="/tenant/requests">Yêu cầu đã gửi</Link>
          <Link to="/tenant/contracts">Hợp đồng thuê</Link>
        </nav>
        <nav aria-label="Dành cho chủ trọ"><h3>Dành cho chủ trọ</h3>
          <Link to="/register/landlord">Đăng ký chủ trọ</Link>
          <Link to="/landlord/dashboard">Cổng quản lý</Link>
          <Link to="/landlord/rooms">Tin cho thuê</Link>
        </nav>
      </div>
      <div className="footer-credit">© {new Date().getFullYear()} Trozi · Phát triển bởi Nguyễn Trí Thắng</div>
    </footer>
  );
}
