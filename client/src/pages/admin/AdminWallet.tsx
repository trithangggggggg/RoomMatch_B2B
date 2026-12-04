import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Wallet, ArrowDownLeft, Clock, History, ChevronLeft, ChevronRight, RefreshCw, Search, Download, TrendingUp, DollarSign } from 'lucide-react';
import api from '../../apis/axiosClient';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

interface WalletSummary {
  confirmedCount: number;
  confirmedAmount: number;
  pendingCount: number;
  pendingAmount: number;
  viewingDeposit: number;
  history: {
    content: Array<{
      id: number;
      tenant: {
        id: number;
        fullName: string;
        phoneNumber: string;
      };
      room: {
        id: number;
        roomName: string;
        landlord: {
          id: number;
          fullName: string;
          phoneNumber: string;
        };
      };
      status: string;
      createdAt: string;
    }>;
    totalPages: number;
  };
}

export const AdminWallet: React.FC = () => {
  const { showToast } = useAuth();
  const [data, setData] = useState<WalletSummary | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const fetchWalletData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/wallet?size=1000`);
      setData(res.data);

      const analyticsRes = await api.get(`/admin/revenue/analytics?year=${selectedYear}`);
      setAnalytics(analyticsRes.data);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải dữ liệu ví cọc', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData();
  }, [selectedYear]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      showToast('Đang tải file báo cáo Excel...', 'info');
      const response = await api.get(`/admin/revenue/export?year=${selectedYear}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Bao_Cao_Vi_Coc_${selectedYear}.xlsx`);
      document.body.appendChild(link);
      link.click();
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      showToast('Xuất báo cáo Excel thành công', 'success');
    } catch (err) {
      showToast('Không thể xuất báo cáo Excel', 'error');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const historyContent = Array.isArray(data?.history?.content) 
    ? data.history.content 
    : (Array.isArray(data?.history) ? data.history : []);

  const filteredHistory = historyContent.filter(h => 
    !h ? false : (
      !searchQuery ||
      h.tenant?.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.tenant?.phoneNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.room?.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.room?.landlord?.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.room?.landlord?.phoneNumber?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  const totalPages = Math.ceil(filteredHistory.length / ITEMS_PER_PAGE);
  const displayedHistory = filteredHistory.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DEPOSIT_CONFIRMED':
        return 'badge-displaying';
      case 'DEPOSIT_SUBMITTED':
        return 'badge-hidden';
      default:
        return 'badge-draft';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'DEPOSIT_CONFIRMED':
        return 'Đã duyệt cọc';
      case 'DEPOSIT_SUBMITTED':
        return 'Chờ duyệt cọc';
      default:
        return 'Chưa xác định';
    }
  };

  if (loading && !data) {
    return <div style={{ padding: '2rem', color: 'var(--text-muted)' }}>Đang tải dữ liệu ví cọc...</div>;
  }

  return (
    <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Header Row */}
      <div className="portal-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>Quản lý Ví cọc & Dòng tiền Admin</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Giám sát số tiền cọc giữ phòng (500.000đ) và tổng giá trị hợp đồng toàn hệ thống.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <select 
            className="input-control"
            style={{ width: 'auto', padding: '0.5rem 1rem' }}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
          >
            <option value={2026}>Năm 2026</option>
            <option value={2025}>Năm 2025</option>
            <option value={2024}>Năm 2024</option>
          </select>

          <button 
            onClick={handleExportExcel} 
            className="btn btn-outline btn-sm" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success)', borderColor: 'var(--success)' }}
            disabled={exporting}
          >
            <Download size={14} /> {exporting ? 'Đang xuất...' : 'Xuất Báo cáo Excel'}
          </button>

          <button 
            onClick={fetchWalletData} 
            className="btn btn-outline btn-sm" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1.5rem'
      }}>
        {/* Card 1: Số dư ví cọc */}
        <div style={{
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          color: '#ffffff',
          padding: '1.5rem',
          borderRadius: '16px',
          boxShadow: '0 10px 15px -3px rgba(16, 185, 129, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <span style={{ fontSize: '0.875rem', opacity: 0.9, fontWeight: 500 }}>Số dư cọc thực tế (Đã duyệt)</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem', color: '#ffffff' }}>
              {(data?.confirmedAmount || 0).toLocaleString('vi-VN')} đ
            </h3>
            <span style={{ fontSize: '0.75rem', opacity: 0.8, display: 'block', marginTop: '0.25rem' }}>
              Từ {data?.confirmedCount || 0} lượt cọc thành công
            </span>
          </div>
          <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', padding: '0.75rem', borderRadius: '12px' }}>
            <Wallet size={26} color="#ffffff" />
          </div>
        </div>

        {/* Card 2: Tiền cọc chờ duyệt */}
        <div style={{
          background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
          color: '#ffffff',
          padding: '1.5rem',
          borderRadius: '16px',
          boxShadow: '0 10px 15px -3px rgba(245, 158, 11, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <span style={{ fontSize: '0.875rem', opacity: 0.9, fontWeight: 500 }}>Tiền cọc chờ duyệt</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem', color: '#ffffff' }}>
              {(data?.pendingAmount || 0).toLocaleString('vi-VN')} đ
            </h3>
            <span style={{ fontSize: '0.75rem', opacity: 0.8, display: 'block', marginTop: '0.25rem' }}>
              Từ {data?.pendingCount || 0} lượt khách khai báo
            </span>
          </div>
          <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', padding: '0.75rem', borderRadius: '12px' }}>
            <Clock size={26} color="#ffffff" />
          </div>
        </div>

        {/* Card 3: GMV Hợp đồng hệ thống */}
        <div style={{
          background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
          color: '#ffffff',
          padding: '1.5rem',
          borderRadius: '16px',
          boxShadow: '0 10px 15px -3px rgba(99, 102, 241, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <span style={{ fontSize: '0.875rem', opacity: 0.9, fontWeight: 500 }}>Tổng GMV Thuê (Active)</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem', color: '#ffffff' }}>
              {(analytics?.gmv || 0).toLocaleString('vi-VN')} đ
            </h3>
            <span style={{ fontSize: '0.75rem', opacity: 0.8, display: 'block', marginTop: '0.25rem' }}>
              Từ {analytics?.activeContractsCount || 0} hợp đồng đang chạy
            </span>
          </div>
          <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', padding: '0.75rem', borderRadius: '12px' }}>
            <DollarSign size={26} color="#ffffff" />
          </div>
        </div>

        {/* Card 4: Mức cọc quy chuẩn */}
        <div style={{
          background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
          color: '#ffffff',
          padding: '1.5rem',
          borderRadius: '16px',
          boxShadow: '0 10px 15px -3px rgba(59, 130, 246, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <span style={{ fontSize: '0.875rem', opacity: 0.9, fontWeight: 500 }}>Mức cọc quy chuẩn</span>
            <h3 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem', color: '#ffffff' }}>
              {(data?.viewingDeposit || 500000).toLocaleString('vi-VN')} đ
            </h3>
            <span style={{ fontSize: '0.75rem', opacity: 0.8, display: 'block', marginTop: '0.25rem' }}>
              Quy chuẩn 1 lượt xem phòng
            </span>
          </div>
          <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', padding: '0.75rem', borderRadius: '12px' }}>
            <ArrowDownLeft size={26} color="#ffffff" />
          </div>
        </div>
      </div>

      {/* Analytics Chart 12 months */}
      {analytics?.monthlyBreakdown && (
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '1.5rem',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <TrendingUp size={18} style={{ color: 'var(--primary)' }} /> Thống kê Tiền cọc Giữ phòng Theo Tháng ({selectedYear})
          </h3>
          <div style={{ height: '320px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.monthlyBreakdown} margin={{ top: 10, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(val) => `${(val / 1000000).toFixed(1)}M`} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip 
                  formatter={(val: any, name: any) => [`${Number(val).toLocaleString('vi-VN')} đ`, name]}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
                <Bar dataKey="confirmedAmount" name="Cọc đã duyệt" fill="#10b981" radius={[4, 4, 0, 0]} stackId="b" barSize={36} />
                <Bar dataKey="pendingAmount" name="Cọc chờ duyệt" fill="#f59e0b" radius={[4, 4, 0, 0]} stackId="b" barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Transaction History Section */}
      <div style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '16px',
        padding: '1.5rem',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <History size={18} style={{ color: 'var(--text-muted)' }} /> Lịch sử Giao dịch Cọc giữ phòng
        </h3>

        {/* Ô tìm kiếm */}
        <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
          <input
            type="text"
            placeholder="Tìm kiếm theo tên khách, chủ trọ, phòng..."
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>

        {filteredHistory.length === 0 ? (
          <div className="empty-state" style={{ padding: '3rem 0' }}>
            <div className="empty-state-icon">💸</div>
            <h3>Không tìm thấy giao dịch nào</h3>
            <p>Không có giao dịch cọc giữ phòng nào phù hợp với từ khóa tìm kiếm.</p>
          </div>
        ) : (
          <>
            <div className="table-container">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Khách thuê (Người nộp)</th>
                    <th>Chủ trọ (Người nhận sau này)</th>
                    <th>Phòng trọ</th>
                    <th style={{ width: '130px' }}>Số tiền</th>
                    <th style={{ width: '180px' }}>Thời gian cập nhật</th>
                    <th style={{ width: '140px' }}>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedHistory.map(tx => (
                    <tr key={tx.id}>
                      <td>
                        <span style={{ fontWeight: 600 }}>{tx.tenant?.fullName || 'N/A'}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SĐT: {tx.tenant?.phoneNumber || 'N/A'}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{tx.room?.landlord?.fullName || 'N/A'}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SĐT: {tx.room?.landlord?.phoneNumber || 'N/A'}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{tx.room?.roomName || 'N/A'}</span>
                      </td>
                      <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {(data?.viewingDeposit || 500000).toLocaleString('vi-VN')} đ
                      </td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : 'N/A'}
                      </td>
                      <td>
                        <span className={`card-badge ${getStatusBadge(tx.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                          {getStatusLabel(tx.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1.5rem' }}>
                <button 
                  disabled={currentPage === 1} 
                  onClick={() => setCurrentPage(currentPage - 1)} 
                  className="btn btn-outline btn-sm"
                >
                  <ChevronLeft size={16} /> Trước
                </button>
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  Trang {currentPage} / {totalPages}
                </span>
                <button 
                  disabled={currentPage === totalPages} 
                  onClick={() => setCurrentPage(currentPage + 1)} 
                  className="btn btn-outline btn-sm"
                >
                  Sau <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

    </div>
  );
};
