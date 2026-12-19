import { money } from '../../utils/money';
import { SettlementTable, type FirstInvoice } from './SettlementTable';
import { CashbackSettings } from './CashbackSettings';
import { DisputeSummary, EscrowReview } from './EscrowReview';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';
import { useAuth } from '../../store/AuthContext';
import { History, ChevronLeft, ChevronRight, RefreshCw, Download, TrendingUp } from 'lucide-react';
import api from '../../apis/axiosClient';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

interface HeldContractDeposit {
  contractId: number;
  roomName: string;
  tenantName: string;
  tenantPhone: string;
  tenantBankName?: string;
  tenantBankAccount?: string;
  tenantBankAccountName?: string;
  landlordName: string;
  landlordBankName?: string;
  landlordBankAccount?: string;
  landlordBankAccountName?: string;
  heldDepositAmount: number;
  depositCustodyStatus: string;
  settlementDeductionAmount: number;
  settlementRefundAmount: number;
  settlementReason?: string;
  settlementTenantNote?: string;
  startDate?: string;
  endDate?: string;
  contractStatus?: string;
}

interface WalletSummary {
  firstInvoices: FirstInvoice[];
  heldDeposits?: HeldContractDeposit[];
  holdingContractDepositAmount?: number;
  pendingDepositReleaseAmount?: number;
  releasedContractDepositAmount?: number;
  realizedCommissionRevenue:number;
  tenantCashbackAmount:number;
  pendingTenantCashbackAmount:number;
  grossCommissionAmount:number;
  pendingCommissionRevenue:number;
  estimate5:number; estimate6:number; estimate7:number;
  holdingDepositAmount:number; pendingDepositAmount:number; refundedDepositAmount:number;
  pendingLandlordPayoutAmount:number; disbursedLandlordPayoutAmount:number;
  pendingFirstInvoiceRefund:number; refundedFirstInvoiceAmount:number;
  confirmedCount: number;
  confirmedAmount: number;
  pendingCount: number;
  pendingAmount: number;
  viewingDeposit: number;
  history: {
    content: Array<{
      id: number; depositAmount?:number;
      postViewingFeedback?: string;
      landlordCancelledAt?: string;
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
  const [activeTab, setActiveTab] = useState<'invoices' | 'contractDeposits' | 'viewingDeposits'>('invoices');
  const [busy,setBusy] = useState(false);
  const [review, setReview] = useState<{id:number; beforeStart:boolean}>();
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

  useEffect(() => {
    if (busy || loading || review) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void fetchWalletData();
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [busy, loading, review, fetchWalletData]);

  const submit = async (url:string,message:string,body?:string | Record<string, unknown>) => {
    if(busy || loading) return false;
    const confirmResult = await Swal.fire({
      title: 'Xác nhận thao tác',
      text: message,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Xác nhận',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#087c28',
      cancelButtonColor: '#64748b',
    });
    if(!confirmResult.isConfirmed) return false;
    setBusy(true);
    try {
      await api.put(url,typeof body === 'string' ? {reason:body} : body ?? {});
      setReview(undefined);
      showToast('Đã cập nhật giao dịch','success');
      await fetchWalletData();
      return true;
    } catch(error) {
      const detail = (error as {response?:{data?:{message?:string}}}).response?.data?.message;
      showToast(detail || 'Không thể xác nhận. Vui lòng kiểm tra lại giao dịch.','error');
      setReview(undefined);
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
  const reviewed = data?.firstInvoices?.find(i => i.id === review?.id &&
    (review?.beforeStart ? i.canRefundBeforeStart : i.payoutStatus === 'DISPUTED'));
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

      <DisputeSummary items={data?.firstInvoices} onReview={id => setReview({id, beforeStart:false})}/>
      {reviewed && review && <EscrowReview key={reviewed.id} invoice={reviewed} beforeStart={review.beforeStart}
        submit={submit} busy={busy || loading} onClose={() => setReview(undefined)} />}
      <CashbackSettings />
      <h3>Doanh thu Phí dịch vụ Sàn</h3>
      <dl className="admin-wallet-metrics">
        <div>
          <dt>Doanh thu ròng đã thu</dt>
          <dd style={{ color: 'var(--primary)' }}>{money(data?.realizedCommissionRevenue)}</dd>
          <small>Phí {money(data?.grossCommissionAmount)} · Đã trừ {money(data?.tenantCashbackAmount)} quà dọn phòng</small>
        </div>
        <div>
          <dt>Doanh thu ròng chờ thu</dt>
          <dd style={{ color: (data?.pendingCommissionRevenue || 0) > 0 ? '#d97706' : undefined }}>{money(data?.pendingCommissionRevenue)}</dd>
          <small>Đã trừ {money(data?.pendingTenantCashbackAmount)} quà trên hóa đơn chờ thanh toán</small>
        </div>
        <div>
          <dt>Tổng doanh thu dự kiến</dt>
          <dd>{money((data?.realizedCommissionRevenue || 0) + (data?.pendingCommissionRevenue || 0))}</dd>
          <small>Đã thu + Chờ thu · GMV {money(analytics?.gmv)}</small>
        </div>
      </dl>

      <h3>Tiền thu hộ & Giải ngân (Không tính vào doanh thu Sàn)</h3>
      <dl className="admin-wallet-metrics">
        <div>
          <dt>Cọc hợp đồng đang giữ hộ</dt>
          <dd style={{ color: 'var(--primary)' }}>{money(data?.holdingContractDepositAmount)}</dd>
          <small>Chờ tất toán {money(data?.pendingDepositReleaseAmount)} · Đã tất toán {money(data?.releasedContractDepositAmount)}</small>
        </div>
        <div>
          <dt>Cọc giữ phòng đang giữ</dt>
          <dd>{money(data?.holdingDepositAmount)}</dd>
          <small>Chờ duyệt {money(data?.pendingDepositAmount)} · Đã hoàn {money(data?.refundedDepositAmount)}</small>
        </div>
        <div>
          <dt>Tiền phòng kỳ 1 chờ giải ngân</dt>
          <dd style={{ color: (data?.pendingLandlordPayoutAmount || 0) > 0 ? '#d97706' : undefined }}>{money(data?.pendingLandlordPayoutAmount)}</dd>
          <small>Tiền phòng tháng 1 (trừ Phí Sàn) chờ nhận phòng / mở khóa</small>
        </div>
        <div>
          <dt>Đã giải ngân kỳ 1 cho Chủ trọ</dt>
          <dd style={{ color: 'var(--primary)' }}>{money(data?.disbursedLandlordPayoutAmount)}</dd>
          <small>Chờ hoàn hủy sớm {money(data?.pendingFirstInvoiceRefund)} · Đã hoàn {money(data?.refundedFirstInvoiceAmount)}</small>
        </div>
      </dl>
      <details open><summary>Biểu đồ dòng tiền năm {selectedYear} · Tổng giá trị hợp đồng hiệu lực (GMV): {money(analytics?.gmv)}</summary>
      {/* Analytics Chart 12 months */}
      {analytics?.monthlyBreakdown && (
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '12px',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h3 style={{ fontSize: '1.05rem', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <TrendingUp size={18} style={{ color: 'var(--primary)' }} /> Thống kê Phí Sàn & Cọc giữ phòng Theo Tháng ({selectedYear})
          </h3>
          <div style={{ height: '220px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.monthlyBreakdown} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(val: number) => val >= 1000000 ? `${(val / 1000000).toFixed(1)}M` : val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  formatter={(val: any, name: any) => [`${Number(val).toLocaleString('vi-VN')} đ`, name]}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-md)', color: 'var(--text-main)', fontSize: '0.85rem' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
                <Bar dataKey="netPlatformRevenue" name="Doanh thu ròng" fill="#087c28" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="tenantCashbackAmount" name="Quà dọn phòng" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="confirmedAmount" name="Cọc giữ phòng đã duyệt" fill="#0ea5e9" radius={[4, 4, 0, 0]} barSize={22} />
                <Bar dataKey="pendingAmount" name="Cọc chờ duyệt" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      </details>
      <nav style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button aria-pressed={activeTab==='invoices'} className={'btn '+(activeTab==='invoices'?'btn-primary':'btn-outline')} onClick={()=>setActiveTab('invoices')}>Hóa đơn kỳ 1 & Giải ngân Chủ trọ</button>
        <button aria-pressed={activeTab==='contractDeposits'} className={'btn '+(activeTab==='contractDeposits'?'btn-primary':'btn-outline')} onClick={()=>setActiveTab('contractDeposits')}>
          Cọc hợp đồng đang giữ ({data?.heldDeposits?.filter(d => d.depositCustodyStatus !== 'RELEASED').length ?? 0})
        </button>
        <button aria-pressed={activeTab==='viewingDeposits'} className={'btn '+(activeTab==='viewingDeposits'?'btn-primary':'btn-outline')} onClick={()=>setActiveTab('viewingDeposits')}>Cọc giữ phòng {money(data?.viewingDeposit)}</button>
      </nav>
      {activeTab === 'invoices' ? <SettlementTable items={data?.firstInvoices ?? []} submit={submit} busy={busy || loading}
        onReview={(id,beforeStart) => setReview({id,beforeStart})}/> :
       activeTab === 'contractDeposits' ? (
        <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '14px',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <h3 style={{ fontSize: '1.05rem', marginBottom: '10px' }}>🛡️ Quỹ Cọc Hợp Đồng Sàn Đang Giữ Hộ</h3>
          {!(data?.heldDeposits && data.heldDeposits.length) ? (
            <div className="empty-state"><p>Chưa có khoản tiền cọc hợp đồng nào đang giữ hộ.</p></div>
          ) : (
            <div className="table-container">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Hợp đồng & Phòng</th>
                    <th>Khách thuê</th>
                    <th>Chủ trọ</th>
                    <th>Tiền cọc giữ</th>
                    <th>Khấu trừ / Hoàn khách</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Đối soát</th>
                  </tr>
                </thead>
                <tbody>
                  {data.heldDeposits.map(item => {
                    const custodyLabels: Record<string, string> = {
                      HELD_BY_PLATFORM: '🛡️ Sàn đang giữ hộ',
                      SETTLEMENT_PROPOSED: '⏳ Chờ khách duyệt khấu trừ',
                      DISPUTED: '⚠️ Đang tranh chấp',
                      READY_TO_RELEASE: '✅ Sẵn sàng hoàn cọc',
                      RELEASED: '✓ Đã tất toán',
                    };
                    const canRelease = ['READY_TO_RELEASE', 'DISPUTED', 'HELD_BY_PLATFORM'].includes(item.depositCustodyStatus);
                    return (
                      <tr key={item.contractId}>
                        <td data-mobile="title">
                          <strong>HĐ #{item.contractId}</strong>
                          <div className="table-subtext">{item.roomName}</div>
                        </td>
                        <td data-label="Khách thuê">
                          <strong>{item.tenantName}</strong>
                          <div className="table-subtext">{item.tenantPhone}</div>
                          {item.tenantBankAccount && (
                            <div className="table-subtext">{item.tenantBankName} · {item.tenantBankAccount}</div>
                          )}
                        </td>
                        <td data-label="Chủ trọ">
                          <strong>{item.landlordName}</strong>
                          {item.landlordBankAccount && (
                            <div className="table-subtext">{item.landlordBankName} · {item.landlordBankAccount}</div>
                          )}
                        </td>
                        <td data-label="Cọc đang giữ" style={{ fontWeight: 700, color: 'var(--primary)' }}>{money(item.heldDepositAmount)}</td>
                        <td data-label="Khấu trừ / Hoàn">
                          <div>Trả chủ: <strong>{money(item.settlementDeductionAmount)}</strong></div>
                          <div>Hoàn khách: <strong style={{ color: 'var(--primary)' }}>{money(item.depositCustodyStatus === 'HELD_BY_PLATFORM' ? item.heldDepositAmount : item.settlementRefundAmount)}</strong></div>
                          {item.settlementReason && <div className="table-subtext">Lý do: {item.settlementReason}</div>}
                          {item.settlementTenantNote && <div className="table-subtext" style={{ color: 'var(--danger)' }}>Khiếu nại khách: {item.settlementTenantNote}</div>}
                        </td>
                        <td data-mobile="state">{custodyLabels[item.depositCustodyStatus] || item.depositCustodyStatus}</td>
                        <td data-mobile="actions" style={{ textAlign: 'right' }}>
                          {canRelease && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy || loading}
                              onClick={async () => {
                                const defaultDed = item.settlementDeductionAmount || 0;
                                const { value, isConfirmed } = await Swal.fire({
                                  title: `Tất toán cọc HĐ #${item.contractId}`,
                                  html: `
                                    <div style="text-align:left;font-size:0.88rem;line-height:1.5">
                                      <p style="margin:0 0 8px">Tiền cọc Sàn đang giữ: <strong>${money(item.heldDepositAmount)}</strong></p>
                                      <p style="margin:0 0 8px">STK Khách thuê: <strong id="adm-bank"></strong></p>
                                      <label style="display:block;font-weight:600;margin-bottom:4px">Khấu trừ trả Chủ trọ (đ):</label>
                                      <input id="adm-ded" type="number" min="0" max="${Number(item.heldDepositAmount)}" value="${Number(defaultDed)}" class="swal2-input" style="margin:0 0 10px;width:100%;box-sizing:border-box" />
                                      <label style="display:block;font-weight:600;margin-bottom:4px">Ghi chú tất toán:</label>
                                      <textarea id="adm-note" rows="2" class="swal2-textarea" placeholder="Đã chuyển khoản hoàn cọc cho khách..." style="margin:0;width:100%;box-sizing:border-box"></textarea>
                                    </div>
                                  `,
                                  showCancelButton: true,
                                  didOpen: popup => {
                                    popup.querySelector('#adm-bank')!.textContent = item.tenantBankName
                                      ? [item.tenantBankName, item.tenantBankAccount, item.tenantBankAccountName].filter(Boolean).join(' · ')
                                      : 'Khách chưa cập nhật STK (liên hệ ' + item.tenantPhone + ')';
                                    popup.querySelector<HTMLTextAreaElement>('#adm-note')!.value = item.settlementReason || '';
                                  },
                                  confirmButtonText: 'Xác nhận đã chuyển hoàn cọc',
                                  cancelButtonText: 'Hủy',
                                  confirmButtonColor: '#087c28',
                                  preConfirm: () => {
                                    const ded = Number((document.getElementById('adm-ded') as HTMLInputElement)?.value || 0);
                                    const note = (document.getElementById('adm-note') as HTMLTextAreaElement)?.value?.trim() || '';
                                    if (!Number.isFinite(ded) || ded < 0 || ded > item.heldDepositAmount) {
                                      Swal.showValidationMessage('Số tiền khấu trừ không hợp lệ');
                                      return false;
                                    }
                                    return { deductionAmount: ded, note };
                                  }
                                });
                                if (!isConfirmed || !value) return;
                                setBusy(true);
                                try {
                                  await api.put(`/admin/contracts/${item.contractId}/deposit/release`, value);
                                  showToast(`Đã tất toán cọc HĐ #${item.contractId}!`, 'success');
                                  await fetchWalletData();
                                } catch (err: any) {
                                  showToast(err.response?.data?.message || 'Không thể tất toán cọc', 'error');
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              {item.depositCustodyStatus === 'DISPUTED' ? 'Phân xử & Tất toán' : 'Xác nhận hoàn cọc'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) :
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
                      <td data-mobile="title">
                        <span style={{ fontWeight: 600 }}>LH{tx.id} · {tx.tenant?.fullName || 'N/A'}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SĐT: {tx.tenant?.phoneNumber || 'N/A'}</div>
                      </td>
                      <td data-label="Chủ trọ">
                        <span style={{ fontWeight: 600 }}>{tx.room?.landlord?.fullName || 'N/A'}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SĐT: {tx.room?.landlord?.phoneNumber || 'N/A'}</div>
                      </td>
                      <td data-label="Phòng trọ">
                        <span style={{ fontWeight: 600 }}>{tx.room?.roomName || 'N/A'}</span>
                      </td>
                      <td data-label="Số tiền" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {(tx.depositAmount ?? data?.viewingDeposit ?? 50000).toLocaleString('vi-VN')} đ
                      </td>
                      <td data-label="Ngày tạo" style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : 'N/A'}
                      </td>
                      <td data-mobile="state">
                        <span className={`card-badge ${getStatusBadge(tx.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                          {getStatusLabel(tx.status)}
                        </span>
                        {tx.landlordCancelledAt && tx.status === 'DEPOSIT_CONFIRMED' && <div>Chủ trọ hủy, cần hoàn cọc</div>}
                        {tx.postViewingFeedback === 'MISMATCH_OR_UNAVAILABLE' && <div>Khách báo sai mô tả hoặc hết phòng</div>}
                      </td>
                      <td data-mobile="actions">
                        {tx.status==='DEPOSIT_SUBMITTED' && <button className="btn btn-primary" disabled={busy||loading}
                          onClick={()=>submit('/rental-requests/'+tx.id+'/admin-confirm-deposit','Đã nhận đủ '+money(tx.depositAmount??data?.viewingDeposit)+' cho LH'+tx.id+'?')}>Duyệt cọc</button>}
                        {tx.status==='DEPOSIT_CONFIRMED' && credited.has(tx.id) && <small>Đã khấu trừ vào hóa đơn kỳ đầu</small>}
                        {!credited.has(tx.id) && ['DEPOSIT_SUBMITTED','DEPOSIT_CONFIRMED'].includes(tx.status) && <button className="btn btn-outline" disabled={busy||loading} onClick={async()=>{
                          const { value: reason, isConfirmed } = await Swal.fire({
                            title: 'Hoàn cọc & mở lại phòng',
                            text: 'Nhập lý do hoàn cọc cho lịch hẹn LH' + tx.id,
                            input: 'text',
                            inputPlaceholder: 'VD: Chủ trọ hủy lịch, phòng không đúng mô tả...',
                            showCancelButton: true,
                            confirmButtonText: 'Tiếp tục',
                            cancelButtonText: 'Hủy',
                            confirmButtonColor: '#087c28',
                            cancelButtonColor: '#64748b',
                            inputValidator: (v) => !v?.trim() ? 'Vui lòng nhập lý do hoàn cọc' : null,
                          });
                          if (!isConfirmed || !reason?.trim()) return;
                          let verifiedMismatch = false;
                          if (tx.postViewingFeedback === 'MISMATCH_OR_UNAVAILABLE' && tx.status === 'DEPOSIT_CONFIRMED') {
                            const finding = await Swal.fire({
                              title: 'Kết quả xác minh', icon: 'question',
                              text: 'Chỉ trừ điểm khi có căn cứ xác nhận phòng sai mô tả. Nếu phòng đã hết, chọn chỉ hoàn cọc.',
                              showDenyButton: true, showCancelButton: true, focusCancel: true,
                              confirmButtonText: 'Sai mô tả, trừ 10 điểm', denyButtonText: 'Chỉ hoàn cọc', cancelButtonText: 'Quay lại',
                            });
                            if (finding.isDismissed) return;
                            verifiedMismatch = finding.isConfirmed;
                          }
                          void submit('/admin/rental-requests/'+tx.id+'/refund-deposit','Đã chuyển hoàn '+money(tx.depositAmount??data?.viewingDeposit)
                            +' cho khách? '+(verifiedMismatch ? 'Chủ trọ sẽ bị trừ 10 điểm.' : 'Phòng sẽ mở lại nếu đủ điều kiện.'),
                            {reason: reason.trim(), verifiedMismatch});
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
