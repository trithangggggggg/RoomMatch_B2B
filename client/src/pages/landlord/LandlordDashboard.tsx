import { LandlordVerificationNotice } from '../../components/LandlordVerificationNotice';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Home, ChevronRight, Inbox, Activity, Download } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { StatusBadge } from '../../components/common/StatusBadge';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

interface Room {
  id: number;
  roomName: string;
  status: string;
  price: number;
  ratingCount?: number;
  ratingAverage?: number;
}

interface Request {
  id: number;
  room: {
    roomName: string;
  };
  tenant: {
    fullName: string;
    phoneNumber: string;
  };
  preferredViewingTime: string;
  status: string;
}

interface Invoice {
  id: number;
  month: number;
  year: number;
  totalAmount: number;
  status: string;
}

export const LandlordDashboard: React.FC = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  
  const [rooms, setRooms] = useState<Room[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [requests, setRequests] = useState<Request[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [revenueStats, setRevenueStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const handleCreateRoomClick = () => {
    if (user?.ekycStatus !== 'VERIFIED') {
      showToast('Tài khoản của bạn chưa xác minh eKYC. Vui lòng xác minh eKYC trước khi đăng phòng trọ!', 'warning');
      navigate('/landlord/profile');
      return;
    }
    navigate('/landlord/rooms/new');
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const roomsRes = await api.get('/rooms/my-listings?size=100');
        setRooms(roomsRes.data.content || []);

        const reqRes = await api.get('/rental-requests/landlord?size=5&status=PENDING');
        setRequests(reqRes.data.content || []);
        setPendingCount(reqRes.data.totalElements || 0);

        try {
          const invoicesRes = await api.get('/v1/invoices/landlord?size=100');
          setInvoices(invoicesRes.data.content || []);
          const statsRes = await api.get('/v1/invoices/landlord/revenue-stats');
          if (statsRes.data && statsRes.data.monthlyBreakdown) {
            setRevenueStats(statsRes.data.monthlyBreakdown);
          }
        } catch (invoiceErr) {
          console.error("Failed to load invoices", invoiceErr);
        }
      } catch (err) {
        console.error(err);
        showToast('Không thể tải số liệu thống kê', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();

    // Check onboarding guide
    if (!localStorage.getItem('landlordHasSeenGuide')) {
      showOnboardingGuide();
      localStorage.setItem('landlordHasSeenGuide', 'true');
    }
  }, []);

  const showOnboardingGuide = () => {
    Swal.fire({
      title: 'Chào mừng Chủ trọ mới!',
      html: `
        <div style="text-align: left; font-size: 0.95rem; line-height: 1.6;">
          <p>Chào mừng bạn đến với nền tảng quản lý phòng trọ. Đây là quy trình 3 bước để bạn bắt đầu:</p>
          <ol style="padding-left: 1.5rem; margin-bottom: 1rem;">
            <li style="margin-bottom: 0.5rem;"><strong>Xác minh danh tính (eKYC):</strong> Vào phần <b style="color: var(--primary)">Tài khoản</b>, cập nhật thông tin và CCCD để được cấp quyền đăng phòng.</li>
            <li style="margin-bottom: 0.5rem;"><strong>Đăng phòng trọ:</strong> Nhấn nút <b style="color: var(--primary)">Đăng phòng trọ mới</b> ở góc phải trang này, điền đầy đủ thông tin và hình ảnh.</li>
            <li><strong>Nhận cọc & Ký hợp đồng:</strong> Khi có khách đặt lịch xem phòng, hãy chốt cọc và tạo <b style="color: var(--primary)">Hợp đồng điện tử</b> ngay trên hệ thống.</li>
          </ol>
          <p>Chúc bạn cho thuê phòng nhanh chóng!</p>
        </div>
      `,
      icon: 'info',
      confirmButtonText: 'Đã hiểu & Bắt đầu',
      confirmButtonColor: 'var(--primary)'
    });
  };

  const safeRooms = Array.isArray(rooms) ? rooms : [];
  const safeInvoices = Array.isArray(invoices) ? invoices : [];
  const safeRevenueStats = Array.isArray(revenueStats) ? revenueStats : [];

  const totalRooms = safeRooms.length;
  const occupiedRooms = safeRooms.filter(r => r.status === 'RENTED').length;
  const emptyRooms = safeRooms.filter(r => r.status === 'DISPLAYING').length;
  
  // Tính doanh thu ước tính theo tháng
  const monthlyRevenue = safeRooms
    .filter(r => r.status === 'RENTED')
    .reduce((sum, r) => sum + (r.price || 0), 0);

  // Tính doanh thu thực tế đã thanh toán (từ các hóa đơn PAID)
  const totalPaidRevenue = safeInvoices
    .filter(inv => inv.status === 'PAID')
    .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);

  // Dữ liệu biểu đồ tỉ lệ lấp đầy
  const pieData = [
    { name: 'Đang cho thuê', value: occupiedRooms },
    { name: 'Phòng đang trống', value: emptyRooms },
  ];
  const COLORS = ['var(--success)', 'var(--warning)'];

  // Tạo dữ liệu biểu đồ doanh thu thực tế 6 tháng gần nhất
  const getRecentMonths = () => {
    const list = [];
    const date = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(date.getFullYear(), date.getMonth() - i, 1);
      list.push({
        monthNumber: d.getMonth() + 1,
        yearNumber: d.getFullYear(),
        name: `Tháng ${d.getMonth() + 1}`
      });
    }
    return list;
  };

  const recentMonths = getRecentMonths();
  const revenueData = safeRevenueStats.length > 0
    ? safeRevenueStats.map(s => ({
        name: String(s.month || ''),
        DoanhThu: Number(s.paid || 0),
        ChuaThu: Number(s.unpaid || 0),
        QuaHan: Number(s.overdue || 0)
      }))
    : recentMonths.map(m => {
        const totalForMonth = safeInvoices
          .filter(inv => inv.status === 'PAID' && inv.month === m.monthNumber && inv.year === m.yearNumber)
          .reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
        return {
          name: m.name,
          DoanhThu: totalForMonth,
          ChuaThu: 0,
          QuaHan: 0
        };
      });

  const today = new Date();
  const monthInvoices = safeInvoices.filter(inv => inv.month === today.getMonth() + 1 && inv.year === today.getFullYear());
  const paidThisMonth = monthInvoices.filter(inv => inv.status === 'PAID').length;
  const reviewCount = safeRooms.reduce((n, room) => n + (room.ratingCount || 0), 0);
  const averageRating = reviewCount ? safeRooms.reduce((n, room) => n + (room.ratingAverage || 0) * (room.ratingCount || 0), 0) / reviewCount : 0;

  if (loading) {
    return (
      <div>
        <div className="portal-title-row">
          <div className="skeleton-line" style={{ width: '280px', height: '28px' }} />
        </div>
        <div className="stats-grid">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="stat-card">
              <div className="skeleton" style={{ width: '44px', height: '44px', borderRadius: 'var(--radius-md)' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', flex: 1 }}>
                <div className="skeleton-line short" style={{ height: '20px' }} />
                <div className="skeleton-line medium" style={{ height: '14px' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="landlord-dashboard animate-fadeIn">
      <LandlordVerificationNotice status={user?.ekycStatus} />

      <div className="portal-title-row">
        <h2>Tổng quan</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-outline" onClick={showOnboardingGuide} >
            <Activity size={16} /> Hướng dẫn sử dụng
          </button>
          <button className="btn btn-outline" onClick={() => showToast('Tính năng xuất Excel đang được phát triển', 'info')}>
            <Download size={16} /> Xuất báo cáo Excel
          </button>
          <button onClick={handleCreateRoomClick} className="btn btn-primary">Đăng phòng trọ mới</button>
        </div>
      </div>

      <section className="dashboard-kpis">
        <article><span>Yêu cầu chờ xử lý</span><strong>{pendingCount}</strong><Link to="/landlord/requests">Xem yêu cầu</Link></article>
        <article><span>Phòng đang trống</span><strong>{emptyRooms} / {totalRooms}</strong><small>Tỷ lệ lấp đầy {totalRooms ? Math.round(100 * occupiedRooms / totalRooms) : 0}%</small></article>
        <article><span>Hóa đơn tháng {today.getMonth() + 1}</span><strong>{paidThisMonth} / {monthInvoices.length}</strong><small>{monthInvoices.length - paidThisMonth} hóa đơn chưa thu</small></article>
        <article><span>Đánh giá trung bình</span><strong>{reviewCount ? averageRating.toLocaleString('vi-VN', {maximumFractionDigits: 1}) : '—'}</strong><small>{reviewCount} lượt đánh giá</small></article>
      </section>

      <div className="landlord-panels">
      <section>
        <div className="section-header-row">
          <h3>Yêu cầu xem phòng đang chờ xử lý ({pendingCount})</h3>
          <Link to="/landlord/requests" style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            Quản lý yêu cầu <ChevronRight size={14} />
          </Link>
        </div>

        {requests.length === 0 ? (
          <div className="landlord-empty">
            <div className="landlord-empty-icon"><Inbox size={24} /></div>
            <h3>Chưa có yêu cầu nào</h3>
            <p>Bạn đã xử lý hết các yêu cầu xem phòng.</p>
          </div>
        ) : (
          <div className="request-list">
            {requests.map(req => (
              <article key={req.id} className="inquiry-row">
                <div className="tenant-initial">{req.tenant.fullName?.charAt(0)}</div>
                <div className="inquiry-info"><strong>{req.tenant.fullName}</strong><span>{req.room.roomName}</span><small>{req.preferredViewingTime || 'Chưa chọn giờ xem'}</small></div>
                <StatusBadge status={req.status} />
                <Link className="btn btn-outline btn-sm" to="/landlord/requests">Xem yêu cầu</Link>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="managed-rooms">
        <div className="section-header-row">
          <h3>Danh sách phòng đang quản lý</h3>
          <Link to="/landlord/rooms">Xem tất cả</Link>
        </div>
        {safeRooms.length === 0 && <p>Bạn chưa đăng phòng nào.</p>}
        {safeRooms.slice(0, 4).map(room => (
          <Link key={room.id} className="managed-room" to={`/landlord/rooms/edit/${room.id}`}>
            <span>{room.roomName}</span>
            <strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong>
            <StatusBadge status={room.status} type="room" />
            <ChevronRight size={16} />
          </Link>
        ))}
      </section>
      </div>
      <details className="revenue-details"><summary>Báo cáo doanh thu</summary>
      <p>Đã thu {totalPaidRevenue.toLocaleString('vi-VN')} đ · Dự kiến {monthlyRevenue.toLocaleString('vi-VN')} đ/tháng</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))', gap: '1.5rem', marginTop: '2rem' }}>
        
        {/* Revenue Chart */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
            <Activity size={18} color="var(--primary)" /> Biểu đồ doanh thu 6 tháng
          </h3>
          <div style={{ height: '300px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis 
                  tickFormatter={(value) => `${(value / 1000000).toFixed(0)}M`} 
                  tick={{ fill: 'var(--text-muted)' }} 
                  axisLine={false} 
                  tickLine={false} 
                />
                <Tooltip 
                  formatter={(value: any, name: any) => {
                    const labelMap: Record<string, string> = { DoanhThu: 'Đã thu', ChuaThu: 'Chờ thu', QuaHan: 'Quá hạn' };
                    return [`${Number(value).toLocaleString('vi-VN')} đ`, labelMap[String(name)] || String(name)];
                  }}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
                <Bar dataKey="DoanhThu" name="Đã thu" fill="var(--success)" radius={[0, 0, 0, 0]} stackId="a" barSize={36} />
                <Bar dataKey="ChuaThu" name="Chờ thu" fill="var(--warning)" radius={[0, 0, 0, 0]} stackId="a" barSize={36} />
                <Bar dataKey="QuaHan" name="Quá hạn" fill="var(--danger)" radius={[4, 4, 0, 0]} stackId="a" barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Occupancy Chart */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
            <Home size={18} color="var(--primary)" /> Tỉ lệ lấp đầy phòng
          </h3>
          <div style={{ height: '300px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value: any) => [`${value} phòng`, 'Số lượng']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      </details>


    </div>
  );
};
