import { Link } from 'react-router-dom';
import { ShieldAlert, Clock } from 'lucide-react';

export function LandlordVerificationNotice({ status }: { status?: string }) {
  if (status === 'VERIFIED') return null;
  const pending = status === 'PENDING';
  const Icon = pending ? Clock : ShieldAlert;
  return (
    <section className="landlord-notice" aria-label="Xác minh danh tính">
      <Icon size={22} aria-hidden="true" />
      <div>
        <strong>{pending ? 'Hồ sơ xác minh đang chờ duyệt' : 'Hoàn tất xác minh danh tính'}</strong>
        <p>{pending
          ? 'Bạn đã gửi hồ sơ. Theo dõi kết quả xét duyệt trong hồ sơ cá nhân.'
          : 'Cập nhật ảnh hai mặt CCCD và thông tin ngân hàng để được xét duyệt đăng phòng và ký hợp đồng.'}</p>
      </div>
      <Link className="btn btn-outline btn-sm" to="/landlord/profile">{pending ? 'Xem hồ sơ' : 'Xác minh ngay'}</Link>
    </section>
  );
}
