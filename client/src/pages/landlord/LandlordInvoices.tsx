import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { EscrowInfo } from '../../components/invoices/EscrowInfo';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Plus, Send, Edit, Trash2, Search, Eye, CheckCircle, X, User, MapPin, Calendar, Wallet, Clock, AlertCircle, Ban } from 'lucide-react';
import api from '../../apis/axiosClient';
import { InvoiceDetailModal } from '../../components/invoices/InvoiceDetailModal';
import Swal from 'sweetalert2';
import './LandlordInvoices.css';

export const LandlordInvoices: React.FC = () => {
  const { showToast } = useAuth();
  const { sendMessage, startConversationWith } = useChat();
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [contracts, setContracts] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  const [searchParams, setSearchParams] = useSearchParams();
  const showDetailId = searchParams.get('showDetail');

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({ month: '', year: '', status: '' });
  
  const [formData, setFormData] = useState({
    contractId: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    electricityIndex: '',
    waterIndex: '',
    internetFee: '',
    serviceFee: '',
    depositFee: '',
    additionalFee: ''
  });

  const { data, isPending: loading, refetch } = usePortalQuery<PortalPage<any>>('invoices', `/v1/invoices/landlord?size=1000`);
  const sending = React.useRef(false);
  const [sendingId, setSendingId] = useState<number>();
  const [sentVersions, setSentVersions] = useState<Record<number, number>>({});
  const invoices = data?.content ?? [];

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, searchQuery]);

  const filteredInvoices = invoices.filter(inv => {
    const matchesMonth = !filters.month || String(inv.month) === filters.month;
    const matchesYear = !filters.year || String(inv.year) === filters.year;
    const matchesStatus = !filters.status || inv.status === filters.status;
    const matchesSearch = !searchQuery || 
      inv.tenantName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.roomName?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesMonth && matchesYear && matchesStatus && matchesSearch;
  });

  const totalPages = Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE);
  const displayedInvoices = filteredInvoices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleOpenForm = async (invoice?: any) => {
    setShowForm(true);
    try {
      const res = await api.get('/v1/contracts/landlord');
      const activeContracts = res.data.content.filter((c: any) => c.status === 'ACTIVE');
      setContracts(activeContracts);
      
      if (invoice) {
        setEditingId(invoice.id);
        setFormData({
          contractId: invoice.contractId,
          month: invoice.month,
          year: invoice.year,
          electricityIndex: invoice.electricityIndex || '',
          waterIndex: invoice.waterIndex || '',
          internetFee: invoice.internetFee || '',
          serviceFee: invoice.serviceFee || '',
          depositFee: invoice.depositFee || '',
          additionalFee: invoice.additionalFee || ''
        });
      } else {
        setEditingId(null);
        if (activeContracts.length > 0) {
          const defaultContract = activeContracts[0];
          setFormData({
            contractId: defaultContract.id.toString(),
            month: new Date().getMonth() + 1,
            year: new Date().getFullYear(),
            electricityIndex: '',
            waterIndex: '',
            internetFee: defaultContract.internetPrice != null ? defaultContract.internetPrice.toString() : '',
            serviceFee: defaultContract.cleaningFee != null ? (defaultContract.cleaningFee * (defaultContract.headcount || 1)).toString() : '',
            depositFee: '',
            additionalFee: ''
          });
        } else {
          setFormData({
            contractId: '',
            month: new Date().getMonth() + 1,
            year: new Date().getFullYear(),
            electricityIndex: '',
            waterIndex: '',
            internetFee: '',
            serviceFee: '',
            depositFee: '',
            additionalFee: ''
          });
        }
      }
    } catch {
      showToast('Lỗi khi tải danh sách hợp đồng', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        electricityIndex: formData.electricityIndex ? Number(formData.electricityIndex) : null,
        waterIndex: formData.waterIndex ? Number(formData.waterIndex) : null,
        internetFee: formData.internetFee ? Number(formData.internetFee) : null,
        serviceFee: formData.serviceFee ? Number(formData.serviceFee) : null,
        depositFee: formData.depositFee ? Number(formData.depositFee) : null,
        additionalFee: formData.additionalFee ? Number(formData.additionalFee) : null,
      };

      if (editingId) {
        await api.put(`/v1/invoices/landlord/${editingId}`, payload);
        showToast('Cập nhật hóa đơn thành công', 'success');
      } else {
        await api.post('/v1/invoices/landlord', payload);
        showToast('Chốt điện nước thành công', 'success');
      }
      setShowForm(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi lưu hóa đơn', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa?',
      text: 'Bạn có chắc chắn muốn xóa hóa đơn này? Thao tác này không thể hoàn tác!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Xóa hóa đơn',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#ef4444',
    });

    if (!result.isConfirmed) return;

    try {
      await api.delete(`/v1/invoices/landlord/${id}`);
      showToast('Đã xóa hóa đơn', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xóa hóa đơn', 'error');
    }
  };

  const handleSendViaChat = async (inv: any, alreadySent: boolean) => {
    if (sending.current) return;
    sending.current = true;
    setSendingId(inv.id);
    try {
      const conv = await startConversationWith(inv.tenantId, inv.roomId);
      if (!conv || conv.partnerId !== inv.tenantId || conv.roomId !== inv.roomId) {
        showToast('Không mở được cuộc trò chuyện của phòng này.', 'error');
        return;
      }
      if (alreadySent) return;
      const sent = await sendMessage(
        inv.tenantId,
        `Hóa đơn tháng ${inv.month}/${inv.year} · ${inv.roomName}`,
        inv.roomId,
        'INVOICE',
        inv.id,
        conv.id
      );
      if (sent) {
        setSentVersions(prev => ({ ...prev, [inv.id]: inv.version ?? 0 }));
        showToast('Đã gửi hóa đơn qua tin nhắn!', 'success');
      }
      await refetch();
    } catch {
      showToast('Lỗi khi gửi hóa đơn qua tin nhắn', 'error');
    } finally {
      sending.current = false;
      setSendingId(undefined);
    }
  };

  const invoiceChatButton = (inv: any) => {
    const alreadySent = inv.sentToChat || sentVersions[inv.id] === (inv.version ?? 0);
    return <button type="button" className="btn btn-outline btn-sm" disabled={sendingId !== undefined}
      onClick={() => handleSendViaChat(inv, alreadySent)}>
      <Send size={14}/>{sendingId === inv.id ? 'Đang mở…' : alreadySent ? 'Mở chat' : 'Gửi hóa đơn'}
    </button>;
  };

  const handleConfirmPaid = async (invoiceId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận thanh toán?',
      text: 'Bạn xác nhận đã nhận được tiền chuyển khoản từ khách thuê cho hóa đơn này.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Đã nhận tiền',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#10b981',
    });

    if (!result.isConfirmed) return;

    try {
      await api.put(`/v1/invoices/${invoiceId}/pay`);
      showToast('Xác nhận thanh toán thành công!', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xác nhận', 'error');
    }
  };

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Quản lý Hóa đơn</h2>
        <button className="btn btn-primary" onClick={() => handleOpenForm()}>
          <Plus size={16} /> Chốt điện nước tháng này
        </button>
      </div>

      <div style={{ 
        marginBottom: '1.5rem', 
        padding: '1rem 1.5rem', 
        display: 'flex', 
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: '1rem', 
        alignItems: 'center',
        backgroundColor: 'var(--bg-card)',
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
        border: '1px solid var(--border-color)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
          <Search size={20} />
          <span style={{ fontWeight: 500 }}>Bộ lọc:</span>
        </div>
        <select 
          className="input-control" 
          style={{ width: '160px', padding: '8px 12px', margin: 0 }}
          value={filters.month}
          onChange={(e) => { setFilters({...filters, month: e.target.value}); }}
        >
          <option value="">Tất cả tháng</option>
          {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => <option key={m} value={m}>Tháng {m}</option>)}
        </select>
        <input 
          type="number" 
          placeholder="Năm (VD: 2024)" 
          className="input-control" 
          style={{ width: '140px', padding: '8px 12px', margin: 0 }}
          value={filters.year}
          onChange={(e) => { setFilters({...filters, year: e.target.value}); }}
        />
        <select 
          className="input-control" 
          style={{ width: '180px', padding: '8px 12px', margin: 0 }}
          value={filters.status}
          onChange={(e) => { setFilters({...filters, status: e.target.value}); }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="UNPAID">Chưa thanh toán</option>
          <option value="PENDING_CONFIRM">Chờ xác nhận</option>
          <option value="CANCELLED">Đã hủy</option>
          <option value="OVERDUE">Quá hạn</option>
          <option value="PAID">Đã thanh toán</option>
        </select>
        <input 
          type="text" 
          placeholder="Tìm theo khách, phòng..." 
          className="input-control" 
          style={{ width: '220px', padding: '8px 12px', margin: 0 }}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => !submitting && setShowForm(false)}>
          <div className="auth-card contract-modal-shell" style={{ width: 'min(95vw, 700px)', maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header contract-modal-header">
              <h3 style={{ color: 'var(--text-heading)', margin: 0 }}>{editingId ? 'Chỉnh sửa hóa đơn' : 'Chốt số điện nước'}</h3>
              <button type="button" className="close-btn" aria-label="Đóng" disabled={submitting} onClick={() => setShowForm(false)}>
                <X size={16} />
              </button>
            </div>
            
            <div className="contract-modal-body">
            <form onSubmit={handleSubmit} className="auth-form" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.15rem' }}>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>Chọn hợp đồng cần chốt</label>
                <select className="input-control" required disabled={!!editingId}
                  value={formData.contractId}
                  onChange={e => {
                    const selectedId = e.target.value;
                    const c = contracts.find(con => con.id.toString() === selectedId);
                    setFormData({
                      ...formData,
                      contractId: selectedId,
                      internetFee: c && c.internetPrice != null ? c.internetPrice.toString() : '',
                      serviceFee: c && c.cleaningFee != null ? (c.cleaningFee * (c.headcount || 1)).toString() : ''
                    });
                  }}
                  style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
                >
                  <option value="">-- Bấm để chọn hợp đồng đang hoạt động --</option>
                  {contracts.map(c => (
                    <option key={c.id} value={c.id}>Phòng {c.roomName} - Khách thuê: {c.tenantName}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Kỳ hóa đơn (Tháng)</label>
                <input type="number" className="input-control" min="1" max="12" required
                  value={formData.month} onChange={e => setFormData({...formData, month: Number(e.target.value)})} />
              </div>
              <div className="form-group">
                <label>Kỳ hóa đơn (Năm)</label>
                <input type="number" className="input-control" required
                  value={formData.year} onChange={e => setFormData({...formData, year: Number(e.target.value)})} />
              </div>

              <div className="form-group">
                <label>Chỉ số điện tiêu thụ (kWh)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.electricityIndex} onChange={e => setFormData({...formData, electricityIndex: e.target.value})} 
                    placeholder="Ví dụ: 150" />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>kWh</span>
                </div>
              </div>
              <div className="form-group">
                <label>Chỉ số nước tiêu thụ (Khối)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.waterIndex} onChange={e => setFormData({...formData, waterIndex: e.target.value})} 
                    placeholder="Ví dụ: 5" />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Khối</span>
                </div>
              </div>

              <div className="form-group">
                <label>Tiền Dịch Vụ / Rác (Tùy chọn)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.serviceFee} onChange={e => setFormData({...formData, serviceFee: e.target.value})} 
                    placeholder="Ví dụ: 50000" />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>VNĐ</span>
                </div>
              </div>
              <div className="form-group">
                <label>Tiền Internet (Tùy chọn)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.internetFee} onChange={e => setFormData({...formData, internetFee: e.target.value})} 
                    placeholder="Ví dụ: 100000" />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>VNĐ</span>
                </div>
              </div>
              <div className="form-group">
                <label>Tiền cọc hợp đồng (nếu có)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.depositFee} onChange={e => setFormData({...formData, depositFee: e.target.value})} 
                    placeholder="Chỉ nhập khi tạo Hóa đơn kỳ đầu tiên" />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>VNĐ</span>
                </div>
              </div>
              <div className="form-group">
                <label>Tiền phát sinh (nếu có)</label>
                <div style={{ position: 'relative' }}>
                  <input type="number" className="input-control"
                    value={formData.additionalFee} onChange={e => setFormData({...formData, additionalFee: e.target.value})} 
                    placeholder="Các chi phí phát sinh khác..." />
                  <span style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>VNĐ</span>
                </div>
              </div>
              
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '1rem', marginTop: '1rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowForm(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={submitting}>
                  {submitting ? 'Đang xử lý...' : (editingId ? 'Lưu thay đổi' : 'Xác nhận tạo Hóa Đơn')}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton />
      ) : filteredInvoices.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💰</div>
          <h3>Không tìm thấy hóa đơn nào</h3>
          <p>Chưa có dữ liệu hoặc không khớp với bộ lọc/từ khóa tìm kiếm của bạn.</p>
        </div>
      ) : (
        <>
          <div className="table-container landlord-invoices-table-wrap desktop-only-table">
            <table className="portal-table landlord-invoices-table">
              <thead>
                <tr>
                  <th style={{ textAlign: 'center', width: '64px' }}>#</th>
                  <th>Khách thuê</th>
                  <th>Phòng trọ</th>
                  <th>Kỳ &amp; hạn nộp</th>
                  <th>Tổng tiền</th>
                  <th style={{ textAlign: 'center' }}>Trạng thái</th>
                  <th>Giải ngân</th>
                  <th style={{ textAlign: 'center', width: '132px' }}>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {displayedInvoices.map(inv => {
                  const fmtDate = (d?: string) => {
                    if (!d) return '—';
                    const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
                    return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
                  };
                  const statusMeta = (() => {
                    switch (inv.status) {
                      case 'PAID': return { cls: 'inv-status-pill--paid', icon: <CheckCircle size={13} />, label: 'Đã thanh toán' };
                      case 'PENDING_CONFIRM': return { cls: 'inv-status-pill--pending', icon: <Clock size={13} />, label: 'Chờ xác nhận' };
                      case 'OVERDUE': return { cls: 'inv-status-pill--overdue', icon: <AlertCircle size={13} />, label: 'Quá hạn' };
                      case 'CANCELLED': return { cls: 'inv-status-pill--cancelled', icon: <Ban size={13} />, label: 'Đã hủy' };
                      default: return { cls: 'inv-status-pill--unpaid', icon: <Clock size={13} />, label: 'Chưa thanh toán' };
                    }
                  })();
                  const otherServices = (inv.internetFee || 0) + (inv.serviceFee || 0) + (inv.additionalFee || 0);
                  return (
                  <tr key={inv.id}>
                    <td style={{ textAlign: 'center' }}>
                      <span className="inv-id-pill">#{inv.id}</span>
                    </td>
                    <td>
                      <div className="inv-tenant-cell">
                        <span className="inv-tenant-avatar"><User size={17} /></span>
                        <div>
                          <div className="inv-tenant-name">{inv.tenantName}</div>
                          <div className={`inv-tenant-tag ${inv.isFirstInvoice ? '' : 'inv-tenant-tag--monthly'}`}>
                            {inv.isFirstInvoice ? 'Hóa đơn kỳ đầu (Qua Sàn)' : 'Hóa đơn hàng tháng'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="inv-room-cell">
                        <div className="inv-room-title">
                          Phòng {inv.roomNumber || '—'} - {inv.roomName}
                        </div>
                        {inv.roomAddress && (
                          <div className="inv-room-address" title={inv.roomAddress}>
                            <MapPin size={13} />
                            <span>{inv.roomAddress}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="inv-period-cell">
                        <span className="inv-period-row">
                          <Calendar size={14} /> Tháng {inv.month}/{inv.year}
                        </span>
                        <span className="inv-period-due">
                          <Calendar size={13} /> Hạn nộp: {fmtDate(inv.dueDate)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="inv-amount-cell">
                        <div className="inv-amount-total">
                          {inv.totalAmount?.toLocaleString('vi-VN')} đ
                        </div>
                        <div className="inv-amount-breakdown">
                          <span>Phòng: {(inv.roomFee || 0).toLocaleString('vi-VN')} đ</span>
                          {inv.depositFee > 0 && <span>Cọc HĐ: {inv.depositFee.toLocaleString('vi-VN')} đ</span>}
                          {inv.electricityFee > 0 && <span>Điện: {inv.electricityFee.toLocaleString('vi-VN')} đ</span>}
                          {inv.waterFee > 0 && <span>Nước: {inv.waterFee.toLocaleString('vi-VN')} đ</span>}
                          {otherServices > 0 && <span>Dịch vụ: {otherServices.toLocaleString('vi-VN')} đ</span>}
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`inv-status-pill ${statusMeta.cls}`}>
                        {statusMeta.icon} {statusMeta.label}
                      </span>
                    </td>
                    <td>
                      {inv.paymentRecipient === 'PLATFORM' && inv.status !== 'CANCELLED' ? (
                        <div className="inv-disburse-card">
                          <div className="inv-disburse-head">
                            <Wallet size={15} />
                            <EscrowInfo invoice={inv} />
                          </div>
                          <div className="inv-disburse-line">
                            <span>Phí Sàn {!inv.refundAmount && !inv.cancelledBeforeStart ? `(${Math.round(inv.platformCommissionRate * 100)}%)` : ''}:</span>
                            <strong>{(inv.platformCommissionAmount || 0).toLocaleString('vi-VN')} đ</strong>
                          </div>
                          {inv.tenantCashbackAmount > 0 && !inv.cancelledBeforeStart && inv.payoutStatus !== 'REFUNDED' && (
                            <div className="inv-disburse-line">
                              <span>Quà Sàn chi trả:</span>
                              <strong>{inv.tenantCashbackAmount.toLocaleString('vi-VN')} đ</strong>
                            </div>
                          )}
                          <div className="inv-disburse-line inv-disburse-line--net">
                            <span>Thực nhận:</span>
                            <strong>{(inv.landlordPayoutAmount || 0).toLocaleString('vi-VN')} đ</strong>
                          </div>
                        </div>
                      ) : (
                        <span className="inv-disburse-direct">
                          <Wallet size={13} /> Trực tiếp chủ trọ
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="inv-actions-stack">
                        <button
                          onClick={() => setSearchParams({ showDetail: inv.id.toString() })}
                          className="btn btn-outline btn-sm"
                        >
                          <Eye size={14} /> Chi tiết
                        </button>
                        {invoiceChatButton(inv)}
                        {inv.paymentRecipient !== 'PLATFORM' && inv.status === 'UNPAID' && (
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button
                              onClick={() => handleOpenForm(inv)}
                              className="btn btn-outline btn-sm"
                              style={{ flex: 1, paddingInline: '6px' }}
                              title="Chỉnh sửa hóa đơn"
                            >
                              <Edit size={13} /> Sửa
                            </button>
                            <button
                              onClick={() => handleDelete(inv.id)}
                              className="btn btn-outline btn-sm"
                              style={{ flex: 1, paddingInline: '6px', color: '#dc3545', borderColor: '#dc3545' }}
                              title="Xóa hóa đơn"
                            >
                              <Trash2 size={13} /> Xóa
                            </button>
                          </div>
                        )}
                        {inv.paymentRecipient !== 'PLATFORM' && inv.status === 'PENDING_CONFIRM' && (
                          <button
                            onClick={() => handleConfirmPaid(inv.id)}
                            className="btn btn-primary btn-sm"
                          >
                            <CheckCircle size={14} /> Xác nhận tiền
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stitch Invoice Cards (<= 768px only) */}
          <div className="mobile-only-cards" aria-label="Danh sách hóa đơn di động">
            {displayedInvoices.map(inv => {
              const fmtDate = (d?: string) => {
                if (!d) return '—';
                const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
                return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
              };
              const statusMeta = (() => {
                switch (inv.status) {
                  case 'PAID': return { cls: 'inv-status-pill--paid', icon: <CheckCircle size={12} />, label: 'Đã thanh toán' };
                  case 'PENDING_CONFIRM': return { cls: 'inv-status-pill--pending', icon: <Clock size={12} />, label: 'Chờ xác nhận' };
                  case 'OVERDUE': return { cls: 'inv-status-pill--overdue', icon: <AlertCircle size={12} />, label: 'Quá hạn' };
                  case 'CANCELLED': return { cls: 'inv-status-pill--cancelled', icon: <Ban size={12} />, label: 'Đã hủy' };
                  default: return { cls: 'inv-status-pill--unpaid', icon: <Clock size={12} />, label: 'Chưa thanh toán' };
                }
              })();
              return (
                <article key={inv.id} className="m-card">
                  <div className="m-card-head-between">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span className="m-id-circle">#{inv.id}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="m-card-title">{inv.tenantName}</div>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: inv.isFirstInvoice ? 'var(--primary)' : 'var(--text-muted)' }}>
                          {inv.isFirstInvoice ? 'Hóa đơn kỳ đầu (Qua Sàn)' : 'Hóa đơn hàng tháng'}
                        </div>
                      </div>
                    </div>
                    <span className={`inv-status-pill ${statusMeta.cls}`} style={{ fontSize: '11.5px', padding: '4px 9px' }}>
                      {statusMeta.icon} {statusMeta.label}
                    </span>
                  </div>

                  <div className="m-card-divider">
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-heading)' }}>
                      Phòng {inv.roomNumber || '—'} - {inv.roomName}
                    </div>
                    {inv.roomAddress && (
                      <div className="m-card-sub">{inv.roomAddress}</div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginTop: '4px' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-heading)' }}>Tháng {inv.month}/{inv.year}</div>
                        <div className="m-card-sub">Hạn nộp: {fmtDate(inv.dueDate)}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="m-card-price" style={{ fontSize: '16px' }}>{inv.totalAmount?.toLocaleString('vi-VN')} đ</div>
                        <div className="m-card-sub">
                          Phòng: {(inv.roomFee || 0).toLocaleString('vi-VN')} đ{inv.depositFee > 0 ? ` · Cọc: ${inv.depositFee.toLocaleString('vi-VN')} đ` : ''}
                        </div>
                      </div>
                    </div>

                    {inv.paymentRecipient === 'PLATFORM' && inv.status !== 'CANCELLED' ? (
                      <div className="m-mint-box" style={{ marginTop: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px', color: 'var(--text-heading)' }}>
                          <Wallet size={15} style={{ color: 'var(--primary)' }} />
                          <EscrowInfo invoice={inv} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          <span>Phí Sàn {!inv.refundAmount && !inv.cancelledBeforeStart ? `(${Math.round(inv.platformCommissionRate * 100)}%)` : ''}:</span>
                          <strong style={{ color: 'var(--text-heading)' }}>{(inv.platformCommissionAmount || 0).toLocaleString('vi-VN')} đ</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-muted)' }}>
                          <span>Thực nhận:</span>
                          <strong style={{ color: 'var(--primary)', fontWeight: 800 }}>{(inv.landlordPayoutAmount || 0).toLocaleString('vi-VN')} đ</strong>
                        </div>
                      </div>
                    ) : (
                      <div className="m-card-sub" style={{ marginTop: '2px' }}>💳 Thu trực tiếp chủ trọ</div>
                    )}
                  </div>

                  <div className="m-card-actions">
                    <button type="button" onClick={() => setSearchParams({ showDetail: inv.id.toString() })} className="btn btn-outline btn-sm">
                      <Eye size={14} /> Chi tiết
                    </button>
                    {invoiceChatButton(inv)}
                    {inv.paymentRecipient !== 'PLATFORM' && inv.status === 'PENDING_CONFIRM' && (
                      <button type="button" onClick={() => handleConfirmPaid(inv.id)} className="btn btn-primary btn-sm">
                        <CheckCircle size={14} /> Xác nhận tiền
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
            <button className="btn btn-outline" disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)}>
              Trang trước
            </button>
            <span style={{ fontWeight: '500' }}>Trang {currentPage} / {totalPages === 0 ? 1 : totalPages}</span>
            <button className="btn btn-outline" disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)}>
              Trang tiếp
            </button>
          </div>
        </>
      )}

      <InvoiceDetailModal 
        open={!!showDetailId} 
        invoiceId={showDetailId ? Number(showDetailId) : null} 
        onClose={() => { searchParams.delete('showDetail'); setSearchParams(searchParams); }} 
      />
    </div>
  );
};
