import { money } from '../../utils/money';
import { SettlementTable, type FirstInvoice } from './SettlementTable';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../store/AuthContext';
import { History, ChevronLeft, ChevronRight, RefreshCw, Download, TrendingUp } from 'lucide-react';
import api from '../../apis/axiosClient';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

interface WalletSummary {
  firstInvoices: FirstInvoice[];
  realizedCommissionRevenue:number;
  pendingCommissionRevenue:number;
  estimate5:number; estimate6:number; estimate7:number;
  holdingDepositAmount:number; pendingDepositAmount:number; refundedDepositAmount:number;
  pendingLandlordPayoutAmount:number; disbursedLandlordPayoutAmount:number;
  confirmedCount: number;
  confirmedAmount: number;
  pendingCount: number;
  pendingAmount: number;
  viewingDeposit: number;
  history: {
    content: Array<{
      id: number; depositAmount?:number;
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
  const [deposits,setDeposits] = useState(false);
  const [busy,setBusy] = useState(false);
  const [data, setData] = useState<WalletSummary | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const fetchWalletData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/wallet?size=1000`);
      const wallet:WalletSummary = res.data;
      const rows = [...wallet.history.content];
      for (let page=1;page<wallet.history.totalPages;page++) {
        const next = await api.get<WalletSummary>('/admin/wallet?size=1000&page='+page);
        rows.push(...next.data.history.content);
      }
      setData({...wallet,history:{...wallet.history,content:rows}});

      const analyticsRes = await api.get(`/admin/revenue/analytics?year=${selectedYear}`);
      setAnalytics(analyticsRes.data);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải dữ liệu ví cọc', 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedYear,showToast]);

  useEffect(() => {
    fetchWalletData();
  }, [fetchWalletData]);

  const submit = async (url:string,message:string,reason?:string) => {
    if(busy || loading || !confirm(message)) return false;
    setBusy(true);
    try {
      await api.put(url,reason ? {reason} : {});
      showToast('Đã cập nhật giao dịch','success');
      await fetchWalletData();
      return true;
    } catch(error) {
      const detail = (error as {response?:{data?:{message?:string}}}).response?.data?.message;
      showToast(detail || 'Không thể xác nhận. Vui lòng kiểm tra lại giao dịch.','error');
      await fetchWalletData();
      return false;
    } finally { setBusy(false) }
  };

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
    } catch {
      showToast('Không thể xuất báo cáo Excel', 'error');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const credited = new Set(data?.firstInvoices?.map(i=>i.viewingRequestId));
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
        return status==='REFUNDED'?'Đã hoàn cọc':status==='DISBURSED'?'Đã gộp kỳ đầu':'Chưa xác định';
    }
  };

  if (loading && !data) {
    return <TableSkeleton />;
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

      <h3>Doanh thu hoa hồng Sàn</h3>
      <dl className="admin-wallet-metrics">
        <div><dt>Hoa hồng đã thu</dt><dd>{money(data?.realizedCommissionRevenue)}</dd></div>
        <div><dt>Hoa hồng chờ thu</dt><dd>{money(data?.pendingCommissionRevenue)}</dd></div>
        <div><dt>Ước tính theo 5% / 6% / 7%</dt><dd>{[data?.estimate5,data?.estimate6,data?.estimate7].map(money).join(' / ')}</dd></div>
      </dl>
      <h3>Tiền giữ hộ & chờ giải ngân</h3>
      <dl className="admin-wallet-metrics">
        <div><dt>Cọc xem phòng đang giữ</dt><dd>{money(data?.holdingDepositAmount)}</dd><small>Chờ duyệt {money(data?.pendingDepositAmount)} · Đã hoàn {money(data?.refundedDepositAmount)}</small></div>
        <div><dt>Kỳ đầu chờ giải ngân</dt><dd>{money(data?.pendingLandlordPayoutAmount)}</dd></div>
        <div><dt>Đã giải ngân cho chủ trọ</dt><dd>{money(data?.disbursedLandlordPayoutAmount)}</dd></div>
      </dl>
      <details><summary>Thống kê cọc năm {selectedYear} · Giá trị hợp đồng hiệu lực {money(analytics?.gmv)}</summary>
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

      </details>
      <nav style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button aria-pressed={!deposits} className={'btn '+(!deposits?'btn-primary':'btn-outline')} onClick={()=>setDeposits(false)}>Hóa đơn kỳ 1 & Giải ngân Chủ trọ</button>
        <button aria-pressed={deposits} className={'btn '+(deposits?'btn-primary':'btn-outline')} onClick={()=>setDeposits(true)}>Cọc xem phòng {money(data?.viewingDeposit)}</button>
      </nav>
      {!deposits ? <SettlementTable items={data?.firstInvoices ?? []} submit={submit} busy={busy || loading}/> :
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
            label="Tất cả trạng thái" options={{ REFUNDED:"Đã hoàn cọc", DISBURSED:"Đã gộp kỳ đầu", DEPOSIT_CONFIRMED: "Cọc đã xác nhận", DEPOSIT_SUBMITTED: "Cọc chờ duyệt" }} />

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
                    <th>Chủ trọ</th>
                    <th>Phòng trọ</th>
                    <th style={{ width: '130px' }}>Số tiền</th>
                    <th style={{ width: '180px' }}>Ngày tạo</th>
                    <th style={{ width: '140px' }}>Trạng thái</th><th>Đối soát</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedHistory.map(tx => (
                    <tr key={tx.id}>
                      <td>
                        <span style={{ fontWeight: 600 }}>LH{tx.id} · {tx.tenant?.fullName || 'N/A'}</span>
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
                        {(tx.depositAmount ?? data?.viewingDeposit ?? 50000).toLocaleString('vi-VN')} đ
                      </td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : 'N/A'}
                      </td>
                      <td>
                        <span className={`card-badge ${getStatusBadge(tx.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                          {getStatusLabel(tx.status)}
                        </span>
                      </td>
                      <td>
                        {tx.status==='DEPOSIT_SUBMITTED' && <button className="btn btn-primary" disabled={busy||loading}
                          onClick={()=>submit('/rental-requests/'+tx.id+'/admin-confirm-deposit','Đã nhận đủ '+money(tx.depositAmount??data?.viewingDeposit)+' cho LH'+tx.id+'?')}>Duyệt cọc</button>}
                        {tx.status==='DEPOSIT_CONFIRMED' && credited.has(tx.id) && <small>Đã khấu trừ vào hóa đơn kỳ đầu</small>}
                        {!credited.has(tx.id) && ['DEPOSIT_SUBMITTED','DEPOSIT_CONFIRMED'].includes(tx.status) && <button className="btn btn-outline" disabled={busy||loading} onClick={()=>{
                          const reason=prompt('Lý do hoàn cọc LH'+tx.id);
                          if(reason?.trim()) void submit('/admin/rental-requests/'+tx.id+'/refund-deposit','Đã chuyển hoàn '+money(tx.depositAmount??data?.viewingDeposit)+' cho khách? Phòng sẽ mở lại nếu đủ điều kiện.',reason.trim());
                        }}>Hoàn cọc & mở phòng</button>}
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
      </div>}

    </div>
  );
};
