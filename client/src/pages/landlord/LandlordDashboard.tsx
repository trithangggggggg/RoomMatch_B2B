import { DashboardSkeleton } from '../../components/skeleton/DashboardSkeleton';
import { RentalContacts } from '../../components/RentalContacts';
import { ReputationPanel } from '../../components/Reputation';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { LandlordVerificationNotice } from '../../components/LandlordVerificationNotice';
import React, { useMemo, useState } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Home, ChevronRight, Inbox, Activity, Download, Calendar } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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
  paymentRecipient?: string;
  payoutStatus?: string;
  landlordPayoutAmount?: number;
  id: number;
  month: number;
  year: number;
  totalAmount: number;
  status: string;
}

const received = (i: Invoice) => i.status === 'PAID' && (i.paymentRecipient !== 'PLATFORM'
  || i.payoutStatus === 'DISBURSED' || i.payoutStatus === 'PARTIALLY_REFUNDED');
const pendingPayment = (i: Invoice) => i.status === 'UNPAID' || i.status === 'PENDING_CONFIRM'
  || (i.status === 'PAID' && !received(i) && i.payoutStatus !== 'REFUNDED');
const addPayout = (sum: number, i: Invoice) =>
  sum + (i.paymentRecipient === 'PLATFORM' ? i.landlordPayoutAmount ?? 0 : i.totalAmount ?? 0);

export const LandlordDashboard: React.FC = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  
  const listings = usePortalQuery<PortalPage<Room>>('rooms', '/rooms/my-listings?size=100');
  const pending = usePortalQuery<PortalPage<Request>>('requests', '/rental-requests/landlord?size=5&status=PENDING');
  const billing = usePortalQuery<PortalPage<Invoice>>('invoices', '/v1/invoices/landlord?size=100');
  const revenue = usePortalQuery<{ monthlyBreakdown: any[] }>('invoices', '/v1/invoices/landlord/revenue-stats');
  const rooms = listings.data?.content ?? [];
  const requests = pending.data?.content ?? [];
  const pendingCount = pending.data?.totalElements ?? 0;
  const invoices = billing.data?.content;
  const revenueStats = revenue.data?.monthlyBreakdown;
  const loading = listings.isPending || pending.isPending || billing.isPending || revenue.isPending;

  const handleCreateRoomClick = () => {
    if (user?.ekycStatus !== 'VERIFIED') {
      showToast('Tài khoản của bạn chưa xác minh eKYC. Vui lòng xác minh eKYC trước khi đăng phòng trọ!', 'warning');
      navigate('/landlord/profile');
      return;
    }
    navigate('/landlord/rooms/new');
  };

  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const currentYear = today.getFullYear();

  type TimeRange = 'this_month' | '3m' | '6m' | '12m' | 'this_year' | 'all' | 'custom';
  const [timeRange, setTimeRange] = useState<TimeRange>('6m');
  const [customMonth, setCustomMonth] = useState<number>(currentMonth);
  const [customYear, setCustomYear] = useState<number>(currentYear);

  const safeRooms = Array.isArray(rooms) ? rooms : [];
  const safeInvoices = useMemo(() => Array.isArray(invoices) ? invoices : [], [invoices]);
  const safeRevenueStats = useMemo(() => Array.isArray(revenueStats) ? revenueStats : [], [revenueStats]);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1]);
    safeInvoices.forEach(inv => {
      if (inv.year) years.add(inv.year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [safeInvoices, currentYear]);

  const { filteredInvoices, chartMonths, periodLabel } = useMemo(() => {
    const makeMonthList = (count: number) => {
      const list: { monthNumber: number; yearNumber: number; name: string }[] = [];
      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(currentYear, currentMonth - 1 - i, 1);
        const m = d.getMonth() + 1;
        const y = d.getFullYear();
        list.push({
          monthNumber: m,
          yearNumber: y,
          name: y === currentYear ? `T${m}` : `T${m}/${String(y).slice(-2)}`,
        });
      }
      return list;
    };

    if (timeRange === 'this_month') {
      const list = [{ monthNumber: currentMonth, yearNumber: currentYear, name: `Tháng ${currentMonth}/${currentYear}` }];
      return {
        filteredInvoices: safeInvoices.filter(inv => inv.month === currentMonth && inv.year === currentYear),
        chartMonths: list,
        periodLabel: `Tháng ${currentMonth}/${currentYear}`,
      };
    }

    if (timeRange === 'custom') {
      const list = [{ monthNumber: customMonth, yearNumber: customYear, name: `Tháng ${customMonth}/${customYear}` }];
      return {
        filteredInvoices: safeInvoices.filter(inv => inv.month === customMonth && inv.year === customYear),
        chartMonths: list,
        periodLabel: `Tháng ${customMonth}/${customYear}`,
      };
    }

    if (timeRange === '3m' || timeRange === '6m' || timeRange === '12m') {
      const count = timeRange === '3m' ? 3 : timeRange === '6m' ? 6 : 12;
      const list = makeMonthList(count);
      const validKeys = new Set(list.map(item => `${item.yearNumber}-${item.monthNumber}`));
      return {
        filteredInvoices: safeInvoices.filter(inv => validKeys.has(`${inv.year}-${inv.month}`)),
        chartMonths: list,
        periodLabel: `${count} tháng gần nhất`,
      };
    }

    if (timeRange === 'this_year') {
      const list = Array.from({ length: 12 }, (_, idx) => ({
        monthNumber: idx + 1,
        yearNumber: currentYear,
        name: `T${idx + 1}`,
      }));
      return {
        filteredInvoices: safeInvoices.filter(inv => inv.year === currentYear),
        chartMonths: list,
        periodLabel: `Năm ${currentYear}`,
      };
    }

    // 'all'
    const map = new Map<string, { monthNumber: number; yearNumber: number; name: string }>();
    safeInvoices.forEach(inv => {
      if (!inv.year || !inv.month) return;
      const key = `${inv.year}-${String(inv.month).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, {
          monthNumber: inv.month,
          yearNumber: inv.year,
          name: `T${inv.month}/${String(inv.year).slice(-2)}`,
        });
      }
    });
    const sorted = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
    return {
      filteredInvoices: safeInvoices,
      chartMonths: sorted.length > 0 ? sorted : makeMonthList(6),
      periodLabel: 'Tất cả thời gian',
    };
  }, [safeInvoices, timeRange, customMonth, customYear, currentMonth, currentYear]);

  const totalRooms = safeRooms.length;
  const occupiedRooms = safeRooms.filter(r => r.status === 'RENTED').length;
  const emptyRooms = safeRooms.filter(r => r.status === 'DISPLAYING').length;
  
  // Tính doanh thu ước tính theo tháng
  const monthlyRevenue = safeRooms
    .filter(r => r.status === 'RENTED')
    .reduce((sum, r) => sum + (r.price || 0), 0);

  // Tính doanh thu thực tế theo bộ lọc thời gian
  const totalPaidRevenue = filteredInvoices.filter(received).reduce(addPayout, 0);
  const totalPendingRevenue = filteredInvoices.filter(pendingPayment).reduce(addPayout, 0);
  const totalOverdueRevenue = filteredInvoices.filter(inv => inv.status === 'OVERDUE').reduce(addPayout, 0);

  // Dữ liệu biểu đồ tỉ lệ lấp đầy
  const pieData = [
    { name: 'Đang cho thuê', value: occupiedRooms },
    { name: 'Phòng đang trống', value: emptyRooms },
  ];
  const COLORS = ['var(--success)', 'var(--warning)'];

  const revenueData = useMemo(() => {
    if (timeRange === '6m' && safeInvoices.length === 0 && safeRevenueStats.length > 0) {
      return safeRevenueStats.map(s => ({
        name: String(s.month || ''),
        DoanhThu: Number(s.paid || 0),
        ChuaThu: Number(s.unpaid || 0),
        QuaHan: Number(s.overdue || 0),
      }));
    }
    return chartMonths.map(m => {
      const monthItems = filteredInvoices.filter(inv => inv.month === m.monthNumber && inv.year === m.yearNumber);
      const paid = monthItems.filter(received).reduce(addPayout, 0);
      const unpaid = monthItems.filter(pendingPayment).reduce(addPayout, 0);
      const overdue = monthItems.filter(inv => inv.status === 'OVERDUE').reduce(addPayout, 0);
      return {
        name: m.name,
        DoanhThu: paid,
        ChuaThu: unpaid,
        QuaHan: overdue,
      };
    });
  }, [timeRange, safeInvoices.length, safeRevenueStats, chartMonths, filteredInvoices]);

  const paidInPeriod = filteredInvoices.filter(received).length;
  const reviewCount = safeRooms.reduce((n, room) => n + (room.ratingCount || 0), 0);
  const averageRating = reviewCount ? safeRooms.reduce((n, room) => n + (room.ratingAverage || 0) * (room.ratingCount || 0), 0) / reviewCount : 0;

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="landlord-dashboard animate-fadeIn">
      <LandlordVerificationNotice status={user?.ekycStatus} />
      <ReputationPanel />

      <div className="portal-title-row">
        <h2>Tổng quan</h2>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '4px 10px' }}>
            <Calendar size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <select
              aria-label="Lọc khoảng thời gian thống kê"
              value={timeRange}
              onChange={e => setTimeRange(e.target.value as TimeRange)}
              style={{ border: 0, background: 'transparent', color: 'var(--text-heading)', fontSize: '0.84rem', fontWeight: 600, outline: 'none', cursor: 'pointer' }}
            >
              <option value="this_month">Tháng này (T{currentMonth}/{currentYear})</option>
              <option value="3m">3 tháng gần nhất</option>
              <option value="6m">6 tháng gần nhất</option>
              <option value="12m">12 tháng gần nhất</option>
              <option value="this_year">Năm {currentYear}</option>
              <option value="all">Tất cả thời gian</option>
              <option value="custom">Chọn tháng / năm...</option>
            </select>
            {timeRange === 'custom' && (
              <>
                <select
                  aria-label="Chọn tháng"
                  value={customMonth}
                  onChange={e => setCustomMonth(Number(e.target.value))}
                  style={{ border: '1px solid var(--border-color)', borderRadius: '6px', background: 'var(--bg-app)', color: 'var(--text-heading)', fontSize: '0.8rem', padding: '2px 6px' }}
                >
                  {Array.from({ length: 12 }, (_, idx) => (
                    <option key={idx + 1} value={idx + 1}>Tháng {idx + 1}</option>
                  ))}
                </select>
                <select
                  aria-label="Chọn năm"
                  value={customYear}
                  onChange={e => setCustomYear(Number(e.target.value))}
                  style={{ border: '1px solid var(--border-color)', borderRadius: '6px', background: 'var(--bg-app)', color: 'var(--text-heading)', fontSize: '0.8rem', padding: '2px 6px' }}
                >
                  {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </>
            )}
          </div>
          <button className="btn btn-outline" onClick={() => window.dispatchEvent(new CustomEvent('roommatch:open-tour'))} >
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
        <article><span>Hóa đơn ({periodLabel})</span><strong>{paidInPeriod} / {filteredInvoices.length}</strong><small>{filteredInvoices.length - paidInPeriod} chưa thu · Đã thu {totalPaidRevenue.toLocaleString('vi-VN')} đ</small></article>
        <article><span>Đánh giá trung bình</span><strong>{reviewCount ? averageRating.toLocaleString('vi-VN', {maximumFractionDigits: 1}) : '—'}</strong><small>{reviewCount} lượt đánh giá</small></article>
      </section>

      <RentalContacts />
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
                <div className="tenant-initial">{req.tenant?.fullName?.charAt(0)}</div>
                <div className="inquiry-info"><strong>{req.tenant?.fullName}</strong><span>{req.room?.roomName}</span><small>{req.preferredViewingTime || 'Chưa chọn giờ xem'}</small></div>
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
      <details className="revenue-details" open><summary>Báo cáo doanh thu ({periodLabel})</summary>
      <p>
        Đã thu <strong>{totalPaidRevenue.toLocaleString('vi-VN')} đ</strong>
        {' · '}Chờ thu <strong>{totalPendingRevenue.toLocaleString('vi-VN')} đ</strong>
        {totalOverdueRevenue > 0 && <> · Quá hạn <strong style={{ color: 'var(--danger)' }}>{totalOverdueRevenue.toLocaleString('vi-VN')} đ</strong></>}
        {' · '}Dự kiến <strong>{monthlyRevenue.toLocaleString('vi-VN')} đ/tháng</strong>
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))', gap: '1.5rem', marginTop: '1.25rem' }}>
        
        {/* Revenue Chart */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
            <Activity size={18} color="var(--primary)" /> Biểu đồ doanh thu ({periodLabel})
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
