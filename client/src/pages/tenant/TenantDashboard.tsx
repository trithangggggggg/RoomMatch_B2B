import { TableSearch, TablePager, useTablePage, requestStatuses } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { RoomImageSlider } from '../../components/RoomImageSlider';
import { Heart, Search, Calendar, ChevronRight, MapPin, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Request {
  id: number;
  room: {
    id: number;
    roomName: string;
    price: number;
    address: string;
  } | null;
  preferredViewingTime: string;
  status: string;
  createdAt: string;
}

interface Room {
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  images: Array<{ id: number; imageUrl: string; isCover: boolean }>;
}

export const TenantDashboard: React.FC = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<Request[]>([]);
  const [recommendedRooms, setRecommendedRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Lấy yêu cầu thuê phòng gần đây
        const reqRes = await api.get('/rental-requests/my-requests?size=5');
        setRequests(reqRes.data.content || []);

        // Lấy danh sách phòng gợi ý
        const roomsRes = await api.get('/rooms/search?size=3');
        setRecommendedRooms(roomsRes.data.content || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();

    // Check onboarding guide
    if (!localStorage.getItem('tenantHasSeenGuide')) {
      showOnboardingGuide();
      localStorage.setItem('tenantHasSeenGuide', 'true');
    }
  }, []);

  const showOnboardingGuide = () => {
    Swal.fire({
      title: 'Chào mừng Khách thuê mới!',
      html: `
        <div style="text-align: left; font-size: 0.95rem; line-height: 1.6;">
          <p>Tìm phòng trọ ưng ý dễ dàng với 3 bước sau:</p>
          <ol style="padding-left: 1.5rem; margin-bottom: 1rem;">
            <li style="margin-bottom: 0.5rem;"><strong>Xác minh danh tính (eKYC):</strong> Để đảm bảo an toàn và được quyền ký Hợp đồng, vui lòng vào <b style="color: var(--primary)">Tài khoản</b> để tải lên CCCD của bạn.</li>
            <li style="margin-bottom: 0.5rem;"><strong>Tìm và Đặt lịch xem phòng:</strong> Khám phá hàng ngàn phòng trọ và gửi yêu cầu đặt lịch xem trực tiếp cho chủ trọ.</li>
            <li><strong>Chuyển cọc & Ký hợp đồng:</strong> Khi ưng ý, bạn có thể chuyển cọc giữ phòng bằng mã VietQR và ký <b style="color: var(--primary)">Hợp đồng điện tử</b> an toàn.</li>
          </ol>
          <p>Chúc bạn sớm tìm được không gian sống lý tưởng!</p>
        </div>
      `,
      icon: 'info',
      confirmButtonText: 'Bắt đầu ngay',
      confirmButtonColor: 'var(--primary)'
    });
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return 'badge-displaying';
      case 'REJECTED': return 'badge-rented';
      case 'PENDING': return 'badge-draft';
      default: return 'badge-hidden';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return 'Được nhận';
      case 'REJECTED': return 'Bị từ chối';
      case 'PENDING': return 'Chờ xử lý';
      default: return 'Đã hủy';
    }
  };

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const filtered = requests.filter(req => (!status || status === req.status) &&
    [req.room?.roomName, req.room?.address, req.preferredViewingTime].some(value =>
      (value || '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  const pagination = useTablePage(filtered, 3);

  if (loading) {
    return (
      <div className="animate-fadeIn">
        <div className="skeleton-line" style={{ width: '300px', height: '32px', marginBottom: '2rem' }} />
        <div className="skeleton" style={{ width: '100%', height: '200px', borderRadius: 'var(--radius-lg)', marginBottom: '2rem' }} />
      </div>
    );
  }

  return (
    <div className="animate-fadeIn" style={{ maxWidth: '1000px', margin: '0 auto' }}>
      
      {/* Welcome Banner */}
      <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)', borderRadius: 'var(--radius-xl)', padding: '2rem', color: 'white', marginBottom: '2rem', boxShadow: 'var(--shadow-md)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'white' }}>Chào mừng trở lại, {user?.fullName}! 👋</h1>
        <p style={{ margin: 0, opacity: 0.9, fontSize: '1rem', maxWidth: '600px', lineHeight: 1.5 }}>
          Bạn đang tìm kiếm không gian sống lý tưởng? Hãy khám phá hàng ngàn phòng trọ chất lượng, giá tốt và liên hệ trực tiếp với chủ trọ trên hệ thống của chúng tôi.
        </p>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
          <button onClick={showOnboardingGuide} className="btn" style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem', borderRadius: 'var(--radius-full)', border: '1px solid rgba(255,255,255,0.4)' }}>
            Hướng dẫn sử dụng
          </button>
          <Link to="/rooms" className="btn" style={{ backgroundColor: 'white', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem', borderRadius: 'var(--radius-full)' }}>
            <Search size={18} /> Khám phá ngay
          </Link>
          <Link to="/tenant/favorites" className="btn btn-outline" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem', borderRadius: 'var(--radius-full)' }}>
            <Heart size={18} /> Đã lưu
          </Link>
          <Link to="/tenant/requests" className="btn btn-outline" style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem', borderRadius: 'var(--radius-full)' }}>
            <Calendar size={18} /> Lịch hẹn xem phòng
          </Link>
        </div>
      </div>

      {/* Recommended Rooms */}
      {recommendedRooms.length > 0 && (
        <div style={{ marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.2rem', margin: 0 }}>✨ Gợi ý phòng trọ cho bạn</h3>
            <Link to="/rooms" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              Xem thêm <ChevronRight size={16} />
            </Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
            {recommendedRooms.map(room => {
              return (
                <Link to={`/rooms/${room.id}`} key={room.id} style={{ display: 'block', backgroundColor: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border-color)', transition: 'all 0.2s ease', boxShadow: 'var(--shadow-sm)', textDecoration: 'none', color: 'inherit' }} onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-4px)'} onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}>
                  <div style={{ height: '160px', width: '100%', position: 'relative' }}>
                    <RoomImageSlider images={room.images} />
                    <div style={{ position: 'absolute', bottom: '10px', left: '10px', backgroundColor: 'rgba(0,0,0,0.6)', color: 'white', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 600 }}>
                      {room.area} m²
                    </div>
                  </div>
                  <div style={{ padding: '1.25rem' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.25rem' }}>
                      {room.price.toLocaleString('vi-VN')} đ/tháng
                    </div>
                    <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-heading)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {room.roomName}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.35rem', color: 'var(--text-muted)', fontSize: '0.8rem', lineHeight: 1.4 }}>
                      <MapPin size={14} style={{ marginTop: '2px', flexShrink: 0 }} />
                      <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{room.address}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent requests */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.2rem', margin: 0 }}>📅 Lịch sử hẹn xem phòng</h3>
          {requests.length > 0 && (
            <Link to="/tenant/requests" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              Xem tất cả <ChevronRight size={16} />
            </Link>
          )}
        </div>

        {requests.length === 0 ? (
          <div className="empty-state" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)' }}>
            <div className="empty-state-icon" style={{ opacity: 0.5 }}>🕒</div>
            <h4 style={{ margin: '0.5rem 0', color: 'var(--text-heading)' }}>Chưa có lịch hẹn nào</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Bạn chưa gửi yêu cầu hẹn xem phòng nào.</p>
          </div>
        ) : (
          <>
          <TableSearch query={query} onQuery={value => { setQuery(value); pagination.setPage(1); }}
            placeholder="Tìm phòng, địa chỉ, lịch hẹn..." filter={status}
            onFilter={value => { setStatus(value); pagination.setPage(1); }} options={requestStatuses} label="Tất cả trạng thái" />
          <div className="table-container" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
            <table className="portal-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th style={{ padding: '1rem' }}>Phòng trọ</th>
                  <th style={{ padding: '1rem' }}>Giá thuê</th>
                  <th style={{ padding: '1rem' }}>Lịch hẹn</th>
                  <th style={{ padding: '1rem' }}>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map(req => (
                  <tr key={req.id}>
                    <td style={{ padding: '1rem' }}>
                      {req.room ? (
                        <>
                          <Link to={`/rooms/${req.room.id}`} style={{ fontWeight: 600, color: 'var(--text-heading)', textDecoration: 'none' }}>
                            {req.room.roomName}
                          </Link>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MapPin size={12} /> {req.room.address}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: 'var(--danger)', fontSize: '0.85rem', fontStyle: 'italic' }}>Phòng trọ không còn tồn tại</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)', padding: '1rem' }}>
                      {req.room ? `${req.room.price.toLocaleString('vi-VN')} đ` : '-'}
                    </td>
                    <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-main)' }}>
                        <Clock size={14} style={{ color: 'var(--text-muted)' }} /> 
                        {req.preferredViewingTime || 'Không yêu cầu'}
                      </div>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span className={`card-badge ${getStatusBadgeClass(req.status)}`} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}>
                        {getStatusLabel(req.status)}
                      </span>
                    </td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan={4}>Không có lịch hẹn phù hợp.</td></tr>}
              </tbody>
            </table>
          </div>
          <TablePager page={pagination.page} pages={pagination.pages} onChange={pagination.setPage} />
          </>
        )}
      </div>
    </div>
  );
};
