import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { AlertTriangle, Eye, CheckCircle, Clock, ChevronLeft, ChevronRight, } from 'lucide-react';
import api from '../../apis/axiosClient';
import { InvoiceDetailModal } from '../../components/invoices/InvoiceDetailModal';
import Swal from 'sweetalert2';
import { EscrowInfo, TenantEscrowActions } from '../../components/invoices/EscrowInfo';

export const TenantInvoices: React.FC = () => {
  const { showToast } = useAuth();
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [searchParams, setSearchParams] = useSearchParams();
  const showDetailId = searchParams.get('showDetail');

  const { data, isPending: loading } = usePortalQuery<PortalPage<any>>('invoices', `/v1/invoices/tenant?size=1000`);
  const invoices = data?.content ?? [];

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
      text: 'Bạn xác nhận đã chuyển khoản tiền phòng theo đúng tài khoản và nội dung trên hóa đơn.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Đã chuyển khoản',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#10b981',
    });

    if (!result.isConfirmed) return;

    try {
      await api.put(`/v1/invoices/${invoiceId}/tenant-confirm`);
      showToast('Đã báo chuyển khoản thành công! Chờ bên nhận xác nhận.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xác nhận', 'error');
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PAID': return 'Đã thanh toán';
      case 'CANCELLED': return 'Đã hủy';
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
    return <TableSkeleton />;
  }

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Hóa đơn / Thanh toán</h2>
      </div>

      <div className="payment-reminder" style={{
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
          Vui lòng thực hiện chuyển khoản vào đúng tài khoản (Sàn thu hộ kỳ đầu, chủ trọ nhận từ kỳ sau) được hiển thị trong mục <strong>"Chi tiết hóa đơn"</strong>. Sau khi chuyển khoản thành công, vui lòng nhấn nút <strong>"Tôi đã chuyển khoản"</strong> để gửi thông báo xác nhận thanh toán cho bên nhận.
        </div>
      </div>

      {invoices.length > 0 && (
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm theo tên phòng, địa chỉ..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={{ UNPAID: "Chưa thanh toán", PAID: "Đã thanh toán", PENDING_CONFIRM: "Chờ xác nhận", OVERDUE: "Quá hạn", CANCELLED: "Đã hủy" }} />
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
                <th>Hóa đơn & Kỳ</th>
                <th>Phòng trọ</th>
                <th>Chu kỳ & Hạn nộp</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {displayedInvoices.map(inv => {
                const fmtDate = (d?: string) => {
                  if (!d) return '—';
                  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
                  return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
                };
                return (
                <tr key={inv.id}>
                  <td data-mobile="title" className="table-cell-nowrap">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-light)', padding: '1px 6px', borderRadius: '6px' }}>
                        #{inv.id}
                      </span>
                      <strong style={{ color: 'var(--text-heading)' }}>Tháng {inv.month}/{inv.year}</strong>
                    </div>
                    {inv.isFirstInvoice && (
                      <div className="table-subtext" style={{ color: 'var(--primary)', fontWeight: 600 }}>Kỳ đầu (Qua Sàn)</div>
                    )}
                  </td>
                  <td data-mobile="wide" data-label="Phòng trọ">
                    <div style={{ fontWeight: 650, color: 'var(--text-heading)' }}>
                      Phòng {inv.roomNumber || '—'} · {inv.roomName}
                    </div>
                    <div className="table-subtext">{inv.roomAddress}</div>
                  </td>
                  <td data-label="Chu kỳ" className="table-cell-nowrap">
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                      {inv.billingStartDate ? `${fmtDate(inv.billingStartDate)} → ${fmtDate(inv.billingEndDate)}` : '—'}
                    </div>
                    <div className="table-subtext">Hạn nộp: {fmtDate(inv.dueDate)}</div>
                  </td>
                  <td data-label="Tổng tiền" className="table-cell-nowrap">
                    <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {inv.totalAmount?.toLocaleString('vi-VN')} đ
                    </div>
                    {inv.tenantCashbackAmount > 0 && inv.status !== 'CANCELLED' &&
                      <div className="table-subtext" style={{ color: 'var(--primary)' }}>🎁 Đã trừ {inv.tenantCashbackAmount.toLocaleString('vi-VN')} đ quà dọn phòng</div>}
                  </td>
                  <td data-mobile="state">
                    <span className={`card-badge ${getStatusBadge(inv.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {getStatusLabel(inv.status)}
                    </span>
                    {inv.paymentRecipient === 'PLATFORM' && <EscrowInfo invoice={inv} />}
                  </td>
                  <td data-mobile="actions" style={{ textAlign: 'right' }}>
                    <div className="table-action-group" style={{ justifyContent: 'flex-end' }}>
                      <button 
                        className="btn btn-outline btn-sm"
                        onClick={() => setSearchParams({ showDetail: inv.id.toString() })}
                      >
                        <Eye size={14} /> Chi tiết
                      </button>

                      {inv.paymentRecipient !== 'PLATFORM' && inv.payoutBlocked && inv.status !== 'PAID' && <small>Tạm dừng chuyển tiền, liên hệ Sàn.</small>}
                      {(inv.paymentRecipient === 'PLATFORM' || !inv.payoutBlocked) && (inv.status === 'UNPAID' || inv.status === 'OVERDUE') && (
                        <button 
                          className="btn btn-primary btn-sm"
                          onClick={() => handleConfirmPayment(inv.id)}
                        >
                          <CheckCircle size={14} /> Tôi đã chuyển khoản
                        </button>
                      )}

                      {inv.paymentRecipient === 'PLATFORM' && <TenantEscrowActions invoice={inv} />}
                      {inv.status === 'PENDING_CONFIRM' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--info)', fontSize: '0.8rem', fontWeight: 500 }}>
                          <Clock size={14} /> Chờ xác nhận...
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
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
