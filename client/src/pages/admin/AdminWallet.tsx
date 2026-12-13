import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { History, ChevronLeft, ChevronRight, RefreshCw, Download, TrendingUp } from 'lucide-react';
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
  const [tableFilter, setTableFilter] = useState('');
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

  const filteredHistory = historyContent.filter(h => !tableFilter || (h?.status) === tableFilter).filter(h => 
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
    return <div style={{ padding: '12px', color: 'var(--text-muted)' }}>Đang tải dữ liệu ví cọc...</div>;
  }

  return (
    <div className="animate-fadeIn admin-wallet-page">
      
      {/* Header Row */}
      <div className="portal-title-row">
        <div>
          <h2>Ví cọc và dòng tiền</h2>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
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

      <dl className="admin-wallet-metrics">
        {[
          { label: 'Tiền cọc đã duyệt', value: data?.confirmedAmount, detail: (data?.confirmedCount ?? 0) + ' giao dịch' },
          { label: 'Tiền cọc chờ duyệt', value: data?.pendingAmount, detail: (data?.pendingCount ?? 0) + ' giao dịch' },
          { label: 'Giá trị hợp đồng hiệu lực', value: analytics?.gmv, detail: (analytics?.activeContractsCount ?? 0) + ' hợp đồng' },
          { label: 'Mức cọc xem phòng', value: data?.viewingDeposit, detail: 'Mỗi lượt xem phòng' },
        ].map(({ label, value, detail }) => <div key={label}>
          <dt>{label}</dt><dd>{value == null ? '—' : value.toLocaleString('vi-VN') + ' đ'}</dd>
          {value != null && <small>{detail}</small>}
        </div>)}
      </dl>

      {/* Analytics Chart 12 months */}
      {analytics?.monthlyBreakdown && (
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '12px',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <TrendingUp size={18} style={{ color: 'var(--primary)' }} /> Thống kê Tiền cọc Giữ phòng Theo Tháng ({selectedYear})
          </h3>
          <div style={{ height: '210px', width: '100%' }}>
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
        padding: '12px',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <History size={18} style={{ color: 'var(--text-muted)' }} /> Lịch sử giao dịch cọc
        </h3>

        {/* Ô tìm kiếm */}
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm kiếm theo tên khách, chủ trọ, phòng..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={{ DEPOSIT_CONFIRMED: "Cọc đã xác nhận", DEPOSIT_SUBMITTED: "Cọc chờ duyệt" }} />

        {filteredHistory.length === 0 ? (
          <div className="empty-state">
            <p>{searchQuery.trim() ? 'Không có giao dịch khớp với từ khóa tìm kiếm.' : 'Chưa có giao dịch cọc.'}</p>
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
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '12px' }}>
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
