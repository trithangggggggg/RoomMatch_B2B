import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Plus, Send, Edit, Trash2, Search, Eye, CheckCircle } from 'lucide-react';
import api from '../../apis/axiosClient';
import { InvoiceDetailModal } from '../../components/invoices/InvoiceDetailModal';
import Swal from 'sweetalert2';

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

  const { data, isPending: loading } = usePortalQuery<PortalPage<any>>('invoices', `/v1/invoices/landlord?size=1000`);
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
    } catch (err) {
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

  const handleSendViaChat = async (inv: any) => {
    try {
      const conv = await startConversationWith(inv.tenantId, inv.roomId);
      sendMessage(
        inv.tenantId,
        `Hóa đơn tiền phòng tháng ${inv.month}/${inv.year} - Phòng ${inv.roomName}. Điện: ${inv.electricityFee?.toLocaleString('vi-VN')} đ, Nước: ${inv.waterFee?.toLocaleString('vi-VN')} đ. Tổng tiền: ${inv.totalAmount?.toLocaleString('vi-VN')} đ`,
        inv.roomId,
        'INVOICE',
        inv.id,
        conv?.id
      );
      showToast('Đã gửi hóa đơn qua tin nhắn!', 'success');
    } catch (err) {
      showToast('Lỗi khi gửi hóa đơn qua tin nhắn', 'error');
    }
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

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PAID': return 'Đã thanh toán';
      case 'PENDING_CONFIRM': return 'Chờ xác nhận';
      case 'OVERDUE': return 'Quá hạn';
      default: return 'Chưa thanh toán';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID': return 'badge-displaying';
      case 'PENDING_CONFIRM': return 'badge-hidden';
      case 'OVERDUE': return 'badge-rented';
      default: return 'badge-draft';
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
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, backdropFilter: 'blur(4px)', animation: 'fadeIn 0.2s ease-out'
        }}>
          <div className="auth-card" style={{ 
            width: '100%', maxWidth: '700px', margin: '0 1rem', maxHeight: '90vh', overflowY: 'auto',
            animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ color: 'var(--text-heading)', margin: 0 }}>{editingId ? 'Chỉnh sửa hóa đơn' : 'Chốt số điện nước'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)' }}>×</button>
            </div>
            
            <form onSubmit={handleSubmit} className="auth-form" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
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
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th style={{ width: '200px' }}>Khách thuê</th>
                  <th>Phòng</th>
                  <th style={{ width: '130px' }}>Kỳ Hóa Đơn</th>
                  <th style={{ width: '120px' }}>Tổng Tiền</th>
                  <th style={{ width: '140px' }}>Trạng thái</th>
                  <th style={{ width: '280px' }}>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {displayedInvoices.map(inv => (
                  <tr key={inv.id}>
                    <td><span style={{ fontWeight: 600 }}>{inv.tenantName}</span></td>
                    <td>
                      <span style={{ fontWeight: 600 }}>Phòng {inv.roomNumber || '—'}</span>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-heading)', marginTop: '2px' }}>{inv.roomName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{inv.roomAddress}</div>
                    </td>
                    <td>Tháng {inv.month}/{inv.year}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{inv.totalAmount?.toLocaleString('vi-VN')} đ</td>
                    <td>
                      <span className={`card-badge ${getStatusBadge(inv.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                        {getStatusLabel(inv.status)}
                      </span>
                      {inv.paymentRecipient === 'PLATFORM' && <div className="payment-info">
                        <strong>Thanh toán qua Sàn</strong>
                        <div>Hoa hồng {Math.round(inv.platformCommissionRate*100)}% · {inv.platformCommissionAmount.toLocaleString('vi-VN')} đ</div>
                        <div>Thực nhận {inv.landlordPayoutAmount.toLocaleString('vi-VN')} đ</div>
                        {inv.payoutStatus==='DISBURSED'?'Đã giải ngân':inv.status==='PAID'?'Chờ Sàn giải ngân':'Chờ khách thanh toán'}
                      </div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          onClick={() => setSearchParams({ showDetail: inv.id.toString() })}
                          className="btn btn-outline" 
                          style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Eye size={14} /> Xem chi tiết
                        </button>
                        <button 
                          onClick={() => handleSendViaChat(inv)}
                          className="btn btn-outline" 
                          style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Send size={14} /> Gửi tin nhắn
                        </button>
                        {inv.paymentRecipient !== 'PLATFORM' && inv.status === 'UNPAID' && (
                          <>
                            <button 
                              onClick={() => handleOpenForm(inv)}
                              className="btn btn-outline" 
                              style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Edit size={14} /> Sửa
                            </button>
                            <button 
                              onClick={() => handleDelete(inv.id)}
                              className="btn btn-outline" 
                              style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', color: '#dc3545', borderColor: '#dc3545' }}
                            >
                              <Trash2 size={14} /> Xóa
                            </button>
                          </>
                        )}
                        {inv.paymentRecipient !== 'PLATFORM' && inv.status === 'PENDING_CONFIRM' && (
                          <button 
                            onClick={() => handleConfirmPaid(inv.id)}
                            className="btn" 
                            style={{ padding: '4px 8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: '#10b981', color: 'white' }}
                          >
                            <CheckCircle size={14} /> Xác nhận đã nhận tiền
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
