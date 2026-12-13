import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { AlertTriangle, Eye, CheckCircle, Clock, ChevronLeft, ChevronRight, } from 'lucide-react';
import api from '../../apis/axiosClient';
import { InvoiceDetailModal } from '../../components/invoices/InvoiceDetailModal';
import Swal from 'sweetalert2';

export const TenantInvoices: React.FC = () => {
  const { showToast } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [searchParams, setSearchParams] = useSearchParams();
  const showDetailId = searchParams.get('showDetail');

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/v1/invoices/tenant?size=1000`);
      setInvoices(res.data.content || []);
    } catch (err) {
      showToast('Không thể tải danh sách hóa đơn', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [showToast]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredInvoices = invoices.filter(inv => !tableFilter || (inv.status) === tableFilter).filter(inv => 
    !searchQuery ||
    inv.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.roomNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.roomAddress?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE);
  const displayedInvoices = filteredInvoices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleConfirmPayment = async (invoiceId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận đã chuyển khoản?',
      text: 'Bạn xác nhận đã chuyển khoản tiền phòng cho chủ trọ. Chủ trọ sẽ nhận được thông báo và xác nhận lại.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Đã chuyển khoản',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#10b981',
    });

    if (!result.isConfirmed) return;

    try {
      await api.put(`/v1/invoices/${invoiceId}/tenant-confirm`);
      showToast('Đã báo chuyển khoản thành công! Chờ chủ trọ xác nhận.', 'success');
      fetchInvoices();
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

  if (loading) {
    return <div style={{ padding: '2rem' }}>Đang tải hóa đơn...</div>;
  }

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Hóa đơn / Thanh toán</h2>
      </div>

      <div style={{
        background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, rgba(251, 191, 36, 0.03) 100%)',
        color: '#d97706',
        padding: '1.25rem 1.5rem',
        borderRadius: '12px',
        marginBottom: '2rem',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '1rem',
        border: '1px solid rgba(245, 158, 11, 0.15)',
        boxShadow: '0 4px 20px -2px rgba(245, 158, 11, 0.05)',
        lineHeight: '1.5'
      }}>
        <AlertTriangle size={20} style={{ marginTop: '3px', flexShrink: 0 }} />
        <div style={{ fontSize: '0.9rem' }}>
          <strong style={{ color: '#b45309', marginRight: '4px' }}>LƯU Ý QUAN TRỌNG:</strong> 
          Vui lòng thực hiện chuyển khoản trực tiếp vào số tài khoản ngân hàng của chủ trọ được hiển thị trong mục <strong>"Chi tiết hóa đơn"</strong>. Sau khi chuyển khoản thành công, vui lòng nhấn nút <strong>"Tôi đã chuyển khoản"</strong> để gửi thông báo xác nhận thanh toán cho chủ trọ.
        </div>
      </div>

      {invoices.length > 0 && (
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm theo tên phòng, địa chỉ..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={{ UNPAID: "Chưa thanh toán", PAID: "Đã thanh toán", PENDING_CONFIRM: "Chờ xác nhận", OVERDUE: "Quá hạn" }} />
      )}

      {invoices.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💰</div>
          <h3>Chưa có hóa đơn nào</h3>
          <p>Bạn chưa có hóa đơn cần thanh toán tháng này.</p>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có hóa đơn nào phù hợp với từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th style={{ width: '130px' }}>Kỳ Hóa Đơn</th>
                <th>Phòng</th>
                <th style={{ width: '180px' }}>Chu kỳ</th>
                <th style={{ width: '120px' }}>Tổng Tiền</th>
                <th style={{ width: '110px' }}>Hạn nộp</th>
                <th style={{ width: '140px' }}>Trạng thái</th>
                <th style={{ width: '220px' }}>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {displayedInvoices.map(inv => (
                <tr key={inv.id}>
                  <td>Tháng {inv.month}/{inv.year}</td>
                  <td>
                    <span style={{ fontWeight: 600 }}>Phòng {inv.roomNumber || '—'}</span>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-heading)', marginTop: '2px' }}>{inv.roomName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{inv.roomAddress}</div>
                  </td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {inv.billingStartDate ? `${inv.billingStartDate} → ${inv.billingEndDate}` : '—'}
                  </td>
                  <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{inv.totalAmount?.toLocaleString('vi-VN')} đ</td>
                  <td style={{ fontSize: '0.85rem' }}>{inv.dueDate}</td>
                  <td>
                    <span className={`card-badge ${getStatusBadge(inv.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {getStatusLabel(inv.status)}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button 
                        className="btn btn-outline" 
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                        onClick={() => setSearchParams({ showDetail: inv.id.toString() })}
                      >
                        <Eye size={14} /> Chi tiết
                      </button>

                      {(inv.status === 'UNPAID' || inv.status === 'OVERDUE') && (
                        <button 
                          className="btn" 
                          style={{ backgroundColor: '#10b981', color: 'white', padding: '0.4rem 0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                          onClick={() => handleConfirmPayment(inv.id)}
                        >
                          <CheckCircle size={14} /> Tôi đã chuyển khoản
                        </button>
                      )}

                      {inv.status === 'PENDING_CONFIRM' && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--info)', fontSize: '0.85rem', fontWeight: 500 }}>
                          <Clock size={14} /> Đang chờ chủ trọ xác nhận...
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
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

      <InvoiceDetailModal 
        open={!!showDetailId} 
        invoiceId={showDetailId ? Number(showDetailId) : null} 
        onClose={() => { searchParams.delete('showDetail'); setSearchParams(searchParams); }}
        onConfirmPayment={handleConfirmPayment}
      />
    </div>
  );
};
