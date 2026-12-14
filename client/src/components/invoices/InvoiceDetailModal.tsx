import { TableSearch, TablePager, useTablePage } from '../common/TableControls';
import React, { useState, useEffect } from 'react';
import { X, FileText, Landmark, CheckCircle } from 'lucide-react';
import api from '../../apis/axiosClient';

interface InvoiceDetailModalProps {
  open: boolean;
  invoiceId: number | null;
  onClose: () => void;
  onConfirmPayment?: (invoiceId: number) => void;
}
const bankNamesMap: Record<string, string> = {
  mb: 'MBBank (Ngân hàng Quân đội)',
  vcb: 'Vietcombank (Ngân hàng Ngoại thương)',
  tcb: 'Techcombank (Ngân hàng Kỹ thương)',
  acb: 'ACB (Ngân hàng Á Châu)',
  bidv: 'BIDV (Ngân hàng Đầu tư & Phát triển)',
  vietinbank: 'VietinBank (Ngân hàng Công thương)',
  tpb: 'TPBank (Ngân hàng Tiên Phong)',
  vpbank: 'VPBank (Ngân hàng Thịnh Vượng)',
  sacombank: 'Sacombank (Ngân hàng Sài Gòn Thương Tín)',
  vib: 'VIB (Ngân hàng Quốc tế)',
  shb: 'SHB (Ngân hàng Sài Gòn - Hà Nội)',
  hdb: 'HDBank (Ngân hàng Phát triển TP.HCM)',
  ocb: 'OCB (Ngân hàng Phương Đông)'
};
export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({ open, invoiceId, onClose, onConfirmPayment }) => {
  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !invoiceId) return;
    const controller = new AbortController();
    setInvoice(null);
    setLoading(true);
    api.get('/v1/invoices/'+invoiceId,{signal:controller.signal})
      .then(res=>{ if(!controller.signal.aborted) setInvoice(res.data) })
      .catch(()=>{ if(!controller.signal.aborted) setInvoice(null) })
      .finally(()=>{ if(!controller.signal.aborted) setLoading(false) });
    return ()=>controller.abort();
  }, [open, invoiceId]);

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

  if (!open || !invoiceId) return null;
  const platform = invoice?.paymentRecipient === 'PLATFORM' || invoice?.isFirstInvoice;
  const bank = platform ? invoice.adminBankId : invoice?.landlordBankName;
  const account = platform ? invoice.adminBankAccountNumber : invoice?.landlordBankAccount;
  const holder = platform ? invoice.adminBankAccountName : invoice?.landlordBankAccountName;
  const memo = platform ? 'RMHD'+invoiceId : 'HD'+invoiceId+' T'+invoice?.month;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1200, padding: '1rem', backdropFilter: 'blur(4px)', animation: 'fadeIn 0.2s ease-out'
    }}>
      <div className="auth-card" style={{ width: '100%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-heading)' }}>
            <FileText size={20} /> Chi tiết Hóa đơn #{invoiceId}
          </h3>
          <button className="btn btn-outline btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        {loading ? <div style={{ padding: '2rem', textAlign: 'center' }}>Đang tải...</div> : invoice?.id === invoiceId ? (
          <div>
            {/* Thông tin chung */}
            <div style={{ marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Phòng:</p>
                <p style={{ margin: 0, fontWeight: 600 }}>Phòng {invoice.roomNumber || '—'}</p>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-heading)', fontWeight: 500 }}>{invoice.roomName}</p>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{invoice.roomAddress}</p>
              </div>
              <div>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Kỳ hóa đơn:</p>
                <p style={{ margin: 0, fontWeight: 600 }}>Tháng {invoice.month}/{invoice.year}</p>
              </div>
              <div>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Khách thuê:</p>
                <p style={{ margin: 0, fontWeight: 600 }}>{invoice.tenantName}</p>
              </div>
              <div>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Trạng thái:</p>
                <span className={`card-badge ${getStatusBadge(invoice.status)}`}>
                  {getStatusLabel(invoice.status)}
                </span>
              </div>
              {invoice.billingStartDate && (
                <div>
                  <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Chu kỳ thanh toán:</p>
                  <p style={{ margin: 0, fontWeight: 600 }}>{invoice.billingStartDate} → {invoice.billingEndDate}</p>
                </div>
              )}
              <div>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Hạn nộp:</p>
                <p style={{ margin: 0, fontWeight: 600, color: invoice.status === 'OVERDUE' ? 'var(--danger)' : 'inherit' }}>{invoice.dueDate}</p>
              </div>
            </div>

            {/* Bảng chi tiết các khoản thu */}
            <InvoiceCharges key={invoice.id ?? invoiceId} invoice={invoice} />


            {platform && <div className="payment-info">
              <strong>Thanh toán qua Sàn RoomMatch</strong>
              <p>Kỳ đầu Sàn thu hộ tiền thuê và tiền cọc. Từ tháng thứ hai, bạn chuyển trực tiếp cho chủ trọ.</p>
              {invoice.viewingDepositCredit > 0 && <p>Đã khấu trừ cọc xem phòng: −{invoice.viewingDepositCredit.toLocaleString('vi-VN')} đ (đã tính vào tổng tiền).</p>}
            </div>}
            {invoice.status !== 'PAID' && (
              <div style={{
                padding: '1rem 1.25rem',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-muted)',
                marginBottom: '1rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                  <Landmark size={18} /> Thông tin chuyển khoản
                </div>
                {bank && account && holder ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Ngân hàng: </span>
                      <strong>{bankNamesMap[bank.toLowerCase()] || bank}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Số TK: </span>
                      <strong style={{ letterSpacing: '1px', color: 'var(--primary)' }}>{account}</strong>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Chủ TK: </span>
                      <strong>{holder}</strong>
                    </div>
                    <div style={{ gridColumn: '1 / -1', marginTop: '0.5rem', padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-card)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      💡 Nội dung CK: <strong style={{ color: 'var(--text-heading)' }}>{memo}</strong>
                    </div>
                    
                    {/* VietQR Code */}
                    <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '1rem', padding: '1rem', backgroundColor: 'var(--bg-card)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 500 }}>
                        Quét mã VietQR để thanh toán nhanh qua App Ngân hàng
                      </div>
                      <img 
                        src={`https://img.vietqr.io/image/${encodeURIComponent(bank.toLowerCase())}-${encodeURIComponent(account)}-compact.png?amount=${invoice.totalAmount}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(holder || '')}`}
                        alt="VietQR Code" 
                        style={{ width: '200px', height: '200px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'white', padding: '8px' }}
                      />
                    </div>
                  </div>
                ) : (
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Chưa có đủ thông tin ngân hàng. Vui lòng liên hệ {platform ? "RoomMatch" : "chủ trọ"}.
                  </p>
                )}
              </div>
            )}

            {/* Nút xác nhận cho tenant */}
            {onConfirmPayment && (invoice.status === 'UNPAID' || invoice.status === 'OVERDUE') && (
              <button
                className="btn"
                style={{
                  width: '100%', padding: '0.75rem', fontSize: '1rem',
                  backgroundColor: '#10b981', color: 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  borderRadius: '10px', fontWeight: 600
                }}
                onClick={() => { onConfirmPayment(invoice.id); onClose(); }}
              >
                <CheckCircle size={18} /> Tôi đã chuyển khoản
              </button>
            )}

            {invoice.status === 'PENDING_CONFIRM' && (
              <div style={{
                padding: '0.75rem 1rem', borderRadius: '10px',
                backgroundColor: '#dbeafe', color: '#1e40af', textAlign: 'center',
                fontWeight: 500, fontSize: '0.9rem'
              }}>
                ⏳ Đã báo chuyển khoản lúc {invoice.tenantConfirmedAt ? new Date(invoice.tenantConfirmedAt).toLocaleString('vi-VN') : '—'}. Đang chờ {platform ? "Sàn" : "chủ trọ"} xác nhận...
              </div>
            )}

            {invoice.status === 'PAID' && (
              <div style={{
                padding: '0.75rem 1rem', borderRadius: '10px',
                backgroundColor: '#d1fae5', color: '#065f46', textAlign: 'center',
                fontWeight: 500, fontSize: '0.9rem'
              }}>
                ✅ Đã thanh toán lúc {invoice.paidAt ? new Date(invoice.paidAt).toLocaleString('vi-VN') : '—'}
              </div>
            )}
          </div>
        ) : (
          <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>Không tìm thấy dữ liệu hóa đơn</div>
        )}
      </div>
    </div>
  );
};

function InvoiceCharges({ invoice }: { invoice: {
  roomFee?: number; electricityFee?: number; electricityIndex?: number;
  waterFee?: number; waterIndex?: number; internetFee?: number;
  serviceFee?: number; depositFee?: number; additionalFee?: number; totalAmount: number;
} }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const charges = [
    { label: 'Tiền phòng', amount: invoice.roomFee, group: 'rent' },
    { label: 'Tiền điện' + (invoice.electricityIndex ? ' (Tiêu thụ: ' + invoice.electricityIndex + ' kWh)' : ''), amount: invoice.electricityFee, group: 'service' },
    { label: 'Tiền nước' + (invoice.waterIndex ? ' (Tiêu thụ: ' + invoice.waterIndex + ' Khối)' : ''), amount: invoice.waterFee, group: 'service' },
    { label: 'Tiền Internet', amount: invoice.internetFee, group: 'service' },
    { label: 'Tiền dịch vụ / rác', amount: invoice.serviceFee, group: 'service' },
  ];
  if (invoice.depositFee && invoice.depositFee > 0) charges.push({ label: 'Tiền cọc hợp đồng', amount: invoice.depositFee, group: 'other' });
  if (invoice.additionalFee && invoice.additionalFee > 0) charges.push({ label: 'Tiền phát sinh', amount: invoice.additionalFee, group: 'other' });
  const filtered = charges.filter(row => (!group || row.group === group) && row.label.toLowerCase().includes(query.trim().toLowerCase()));
  const pagination = useTablePage(filtered, 5);
  return <section aria-label="Chi tiết các khoản thu">
    <TableSearch query={query} onQuery={value => { setQuery(value); pagination.setPage(1); }}
      placeholder="Tìm khoản thu..." filter={group} onFilter={value => { setGroup(value); pagination.setPage(1); }}
      options={{ rent: 'Tiền phòng', service: 'Dịch vụ', other: 'Khoản khác' }} label="Tất cả khoản thu" />
    <div className="table-container" tabIndex={0} aria-label="Các khoản thu">
      <table className="portal-table">
        <thead><tr><th>Khoản thu</th><th style={{ textAlign: 'right' }}>Thành tiền</th></tr></thead>
        <tbody>{pagination.rows.map(row => <tr key={row.label}><td>{row.label}</td>
          <td style={{ textAlign: 'right' }}>{row.amount?.toLocaleString('vi-VN')} đ</td></tr>)}
          {!filtered.length && <tr><td colSpan={2}>Không có khoản thu phù hợp.</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="invoice-table-total"><strong>Tổng hóa đơn</strong><strong>{invoice.totalAmount?.toLocaleString('vi-VN')} đ</strong></div>
    <TablePager page={pagination.page} pages={pagination.pages} onChange={pagination.setPage} />
  </section>;
}
