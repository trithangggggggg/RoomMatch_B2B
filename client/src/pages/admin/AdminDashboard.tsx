import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Users, Home, ShieldAlert, Layers, ShieldCheck, BadgeCheck, FileText, Settings, Activity, TrendingUp, DollarSign, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

interface Report {
  id: number;
  reporter: {
    fullName: string;
  };
  room: {
    roomName: string;
  };
  reason: string;
  status: string;
}

const COLORS_BAR = ['#4f46e5', '#10b981', '#ef4444', '#f59e0b'];

export const AdminDashboard: React.FC = () => {
  const { showToast } = useAuth();

  const [userCount, setUserCount] = useState(0);
  const [roomCount, setRoomCount] = useState(0);
  const [reports, setReports] = useState<Report[]>([]);
  const [amenityCount, setAmenityCount] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [depositHistory, setDepositHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdminStats = async () => {
      try {
        const usersRes = await api.get('/admin/users?size=1');
        setUserCount(usersRes.data.totalElements || 0);

        const roomsRes = await api.get('/admin/rooms?size=1');
        setRoomCount(roomsRes.data.totalElements || 0);

        const reportsRes = await api.get('/admin/reports');
        const reportsData = reportsRes.data;
        setReports(Array.isArray(reportsData) ? reportsData : (reportsData?.content || []));

        const amenitiesRes = await api.get('/amenities');
        setAmenityCount(amenitiesRes.data.length || 0);

        try {
          const walletRes = await api.get('/admin/wallet?size=100');
          setTotalRevenue(walletRes.data.confirmedAmount || 0);
          setDepositHistory(walletRes.data.history?.content || []);
        } catch (walletErr) {
          console.error("Failed to load wallet stats", walletErr);
        }

      } catch (err) {
        console.error(err);
        showToast('Không thể tải số liệu thống kê quản trị', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchAdminStats();
  }, []);

  const pendingReportsCount = reports.filter(r => r.status === 'PENDING').length;

  if (loading) {
    return (
      <div>
        <div className="portal-title-row">
          <div className="skeleton-line" style={{ width: '300px', height: '28px' }} />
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

  // -- Thống kê doanh thu ví cọc hệ thống --
  
  // Tính doanh thu 6 tháng gần nhất từ lịch sử giao dịch cọc
  const getRecentMonthsAdmin = () => {
    const list = [];
    const date = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(date.getFullYear(), date.getMonth() - i, 1);
      list.push({
        monthNumber: d.getMonth(),
        yearNumber: d.getFullYear(),
        name: `Tháng ${d.getMonth() + 1}`
      });
    }
    return list;
  };

  const recentMonthsAdmin = getRecentMonthsAdmin();
  const safeDepositHistory = Array.isArray(depositHistory) ? depositHistory : [];
  const safeReports = Array.isArray(reports) ? reports : [];

  const revenueData = recentMonthsAdmin.map(m => {
    const monthlyConfirmedCount = safeDepositHistory.filter(req => {
      if (!req || req.status !== 'DEPOSIT_CONFIRMED' || !req.createdAt) return false;
      const cDate = new Date(req.createdAt);
      return cDate.getMonth() === m.monthNumber && cDate.getFullYear() === m.yearNumber;
    }).length;

    const viewingDepositFee = 500000;
    return {
      month: m.name,
      tienCoc: monthlyConfirmedCount * viewingDepositFee
    };
  });

  // Cơ cấu doanh thu ví cọc xem phòng (Đã duyệt vs Chờ duyệt)
  const pendingCount = safeDepositHistory.filter(req => req && req.status === 'DEPOSIT_SUBMITTED').length;
  const viewingDepositFee = 500000;

  const revenuePieData = [
    { name: 'Cọc đã xác nhận', value: totalRevenue },
    { name: 'Cọc chờ duyệt', value: pendingCount * viewingDepositFee },
  ];
  const COLORS_REVENUE = ['#10b981', '#f59e0b'];

  // Bar: Tổng quan hệ thống
  const barData = [
    { name: 'Thành viên', value: userCount },
    { name: 'Phòng trọ', value: roomCount },
    { name: 'Báo cáo', value: safeReports.length },
    { name: 'Tiện ích', value: amenityCount }
  ];

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Bảng điều khiển Quản trị viên</h2>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-icon-wrapper primary" style={{ width: '38px', height: '38px' }}>
            <DollarSign size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-value" style={{ fontSize: '1.1rem' }}>{totalRevenue.toLocaleString('vi-VN')}đ</span>
            <span className="stat-label" style={{ fontSize: '0.72rem' }}>Doanh thu hệ thống (Cọc đã duyệt)</span>
          </div>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-icon-wrapper success" style={{ width: '38px', height: '38px' }}>
            <Users size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-value" style={{ fontSize: '1.1rem' }}>{userCount}</span>
            <span className="stat-label" style={{ fontSize: '0.72rem' }}>Tổng thành viên</span>
          </div>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-icon-wrapper info" style={{ width: '38px', height: '38px' }}>
            <Home size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-value" style={{ fontSize: '1.1rem' }}>{roomCount}</span>
            <span className="stat-label" style={{ fontSize: '0.72rem' }}>Tổng phòng trọ</span>
          </div>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-icon-wrapper danger" style={{ width: '38px', height: '38px' }}>
            <ShieldAlert size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-value" style={{ fontSize: '1.1rem' }}>{pendingReportsCount}</span>
            <span className="stat-label" style={{ fontSize: '0.72rem' }}>Báo cáo chưa xử lý</span>
          </div>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-icon-wrapper warning" style={{ width: '38px', height: '38px' }}>
            <Layers size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-value" style={{ fontSize: '1.1rem' }}>{amenityCount}</span>
            <span className="stat-label" style={{ fontSize: '0.72rem' }}>Danh mục tiện ích</span>
          </div>
        </div>
      </div>

      {/* Charts Grid - 2 columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '1.5rem', marginTop: '2rem' }}>

        {/* Chart 1: Doanh thu 6 tháng (Stacked Bar) */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
            <TrendingUp size={18} color="var(--primary)" /> Doanh thu 6 tháng gần nhất
          </h3>
          <div style={{ height: '280px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData} margin={{ top: 10, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(value: number) => `${(value / 1_000_000).toFixed(0)}M`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: any, name: any) => [`${Number(value).toLocaleString('vi-VN')}đ`, name]}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
                <Bar dataKey="tienCoc" name="Tiền cọc xem phòng" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Cơ cấu doanh thu tháng này (Pie) */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
            <Wallet size={18} color="var(--success)" /> Cơ cấu doanh thu ví cọc
          </h3>
          <div style={{ height: '280px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={revenuePieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {revenuePieData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS_REVENUE[index % COLORS_REVENUE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any) => [`${Number(value).toLocaleString('vi-VN')}đ`, 'Doanh thu']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)', fontSize: '0.82rem' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Bar Chart — Phân bổ hệ thống (full width) */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)', gridColumn: '1 / -1' }}>
          <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
            <Activity size={18} color="var(--info)" /> Phân bổ tổng quan Hệ thống
          </h3>
          <div style={{ height: '280px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={50}>
                  {barData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS_BAR[index % COLORS_BAR.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Section: Reports + Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '2rem', marginTop: '2rem' }}>
        {/* Recent reports */}
        <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
          <div className="section-header-row" style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1rem' }}>Báo cáo vi phạm gần đây</h3>
            <Link to="/admin/reports" style={{ fontSize: '0.8rem' }}>Xem tất cả báo cáo</Link>
          </div>

          {reports.length === 0 ? (
            <div className="empty-state" style={{ padding: '2rem' }}>
              <div className="empty-state-icon">🛡️</div>
              <h4 style={{ margin: '0.5rem 0' }}>Không có báo cáo</h4>
              <p style={{ fontSize: '0.85rem' }}>Hiện tại không có báo cáo vi phạm nào trên hệ thống.</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th style={{ padding: '0.75rem' }}>Phòng bị báo cáo</th>
                    <th style={{ padding: '0.75rem' }}>Lý do vi phạm</th>
                    <th style={{ padding: '0.75rem' }}>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.slice(0, 4).map(rep => (
                    <tr key={rep.id}>
                      <td style={{ padding: '0.75rem' }}>{rep.room?.roomName || 'N/A'}</td>
                      <td style={{ maxWidth: '200px', fontSize: '0.8rem', lineHeight: 1.4, padding: '0.75rem' }}>{rep.reason}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <span className={`card-badge ${rep.status === 'PENDING' ? 'badge-draft' : rep.status === 'RESOLVED' ? 'badge-displaying' : 'badge-rented'}`} style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}>
                          {rep.status === 'PENDING' ? 'Chờ xử lý' : rep.status === 'RESOLVED' ? 'Đã giải quyết' : 'Từ chối'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div>
          <div style={{ backgroundColor: 'var(--bg-card)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', position: 'sticky', top: '80px' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Settings size={18} style={{ color: 'var(--text-main)' }} /> Thao tác nhanh
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <Link to="/admin/users" className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '0.75rem', padding: '0.75rem', width: '100%', textAlign: 'left', borderColor: 'var(--border-color)', color: 'var(--text-heading)' }}>
                <div style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.4rem', borderRadius: 'var(--radius-sm)' }}>
                  <Users size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Quản lý Tài khoản</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Xem, khóa hoặc duyệt tài khoản</div>
                </div>
              </Link>

              <Link to="/admin/rooms" className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '0.75rem', padding: '0.75rem', width: '100%', textAlign: 'left', borderColor: 'var(--border-color)', color: 'var(--text-heading)' }}>
                <div style={{ background: 'var(--success-light)', color: 'var(--success)', padding: '0.4rem', borderRadius: 'var(--radius-sm)' }}>
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Phê duyệt Tin đăng</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Duyệt các bài đăng phòng mới</div>
                </div>
              </Link>

              <Link to="/admin/ekyc" className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '0.75rem', padding: '0.75rem', width: '100%', textAlign: 'left', borderColor: 'var(--border-color)', color: 'var(--text-heading)' }}>
                <div style={{ background: 'var(--info-light)', color: 'var(--info)', padding: '0.4rem', borderRadius: 'var(--radius-sm)' }}>
                  <BadgeCheck size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Xác minh eKYC</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Kiểm tra CCCD Chủ trọ</div>
                </div>
              </Link>

              <Link to="/admin/rental-requests" className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '0.75rem', padding: '0.75rem', width: '100%', textAlign: 'left', borderColor: 'var(--border-color)', color: 'var(--text-heading)' }}>
                <div style={{ background: 'var(--warning-light)', color: 'var(--warning)', padding: '0.4rem', borderRadius: 'var(--radius-sm)' }}>
                  <FileText size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Yêu cầu thuê phòng</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Theo dõi lịch sử giao dịch thuê</div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
