import React, { useState, useEffect } from 'react';
import { X, FileText, Landmark, CheckCircle, Copy, Check } from 'lucide-react';
import api from '../../apis/axiosClient';
import { EscrowInfo, TenantEscrowActions } from './EscrowInfo';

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

const formatDateVN = (dateStr?: string) => {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : dateStr;
};

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({ open, invoiceId, onClose, onConfirmPayment }) => {
  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | null>(null);

  useEffect(() => {
    if (!open || !invoiceId) return;
    const controller = new AbortController();
    setInvoice(null);
    setLoading(true);
    api.get('/v1/invoices/' + invoiceId, { signal: controller.signal })
      .then(res => { if (!controller.signal.aborted) setInvoice(res.data); })
      .catch(() => { if (!controller.signal.aborted) setInvoice(null); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [open, invoiceId]);

  const handleCopy = (value: string, field: 'account' | 'memo') => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(prev => (prev === field ? null : prev)), 1800);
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

  if (!open || !invoiceId) return null;

  const platform = invoice?.paymentRecipient === 'PLATFORM' || invoice?.isFirstInvoice;
  const bankBlocked = !platform && invoice?.payoutBlocked;
  const bank = platform ? invoice.adminBankId : invoice?.landlordBankName;
  const account = platform ? invoice.adminBankAccountNumber : invoice?.landlordBankAccount;
  const holder = platform ? invoice.adminBankAccountName : invoice?.landlordBankAccountName;
  const memo = platform ? 'RMHD' + invoiceId : 'HD' + invoiceId + ' T' + invoice?.month;

  return (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1200, padding: '1rem', backdropFilter: 'blur(4px)', animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={onClose}
    >
      <div
        className="auth-card contract-modal-shell invoice-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header contract-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-heading)' }}>
              <FileText size={20} /> Chi tiết Hóa đơn #{invoiceId}
            </h3>
            {invoice?.id === invoiceId && (
              <span className={`card-badge ${getStatusBadge(invoice.status)}`}>
                {getStatusLabel(invoice.status)}
              </span>
            )}
          </div>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="contract-modal-body">
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải chi tiết hóa đơn...</div>
          ) : invoice?.id === invoiceId ? (
            <div className="invoice-modal-grid">
              {/* TRANG TRÁI: Thông tin chung & Bảng khoản thu */}
              <div className="invoice-modal-pane">
                <div className="invoice-meta-grid">
                  <div>
                    <p className="invoice-meta-label">Phòng</p>
                    <p className="invoice-meta-value">Phòng {invoice.roomNumber || '—'}</p>
                    <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-heading)', fontWeight: 500 }}>
                      {invoice.roomName}
                    </p>
                    {invoice.roomAddress && (
                      <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                        {invoice.roomAddress}
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    <div>
                      <p className="invoice-meta-label">Kỳ hóa đơn</p>
                      <p className="invoice-meta-value">Tháng {invoice.month}/{invoice.year}</p>
                    </div>
                    <div>
                      <p className="invoice-meta-label">Khách thuê</p>
                      <p className="invoice-meta-value">{invoice.tenantName}</p>
                    </div>
                  </div>
                  {invoice.billingStartDate && (
                    <div>
                      <p className="invoice-meta-label">Chu kỳ thanh toán</p>
                      <p className="invoice-meta-value">
                        {formatDateVN(invoice.billingStartDate)} → {formatDateVN(invoice.billingEndDate)}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="invoice-meta-label">Hạn nộp</p>
                    <p className="invoice-meta-value" style={{ color: invoice.status === 'OVERDUE' ? 'var(--danger)' : undefined }}>
                      {formatDateVN(invoice.dueDate)}
                    </p>
                  </div>
                </div>

                <InvoiceCharges invoice={invoice} />
              </div>

              {/* TRANG PHẢI: Thanh toán, VietQR & Xác nhận */}
              <div className="invoice-modal-pane invoice-modal-pane--right">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {platform && (
                    <div className="payment-info" style={{ margin: 0, padding: '8px 10px', fontSize: '0.78rem', lineHeight: 1.38 }}>
                      <strong>Thanh toán qua Sàn RoomMatch</strong>
                      <p style={{ margin: '2px 0 0' }}>
                        Kỳ đầu Sàn thu hộ tiền thuê và tiền cọc. Từ tháng thứ hai, bạn chuyển trực tiếp cho chủ trọ.
                      </p>
                    </div>
                  )}

                  {platform && <EscrowInfo invoice={invoice} detail />}
                  {platform && onConfirmPayment && <TenantEscrowActions invoice={invoice} onDone={onClose} />}
                  {invoice.status === 'CANCELLED' ? <strong>Hóa đơn đã hủy. Vui lòng không chuyển tiền.</strong>
                    : bankBlocked && invoice.status !== 'PAID' ? <strong>Tạm dừng thanh toán. Vui lòng liên hệ Sàn để đối soát tài khoản nhận tiền.</strong>
                    : invoice.status !== 'PAID' ? (
                    <div className="invoice-bank-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-heading)' }}>
                        <Landmark size={15} /> Thông tin chuyển khoản
                      </div>

                      {bank && account && holder ? (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.28rem', fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                              <span style={{ color: 'var(--text-muted)' }}>Ngân hàng:</span>
                              <strong style={{ textAlign: 'right' }}>{bankNamesMap[bank.toLowerCase()] || bank}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                              <span style={{ color: 'var(--text-muted)' }}>Số tài khoản:</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                <strong style={{ letterSpacing: '0.5px', color: 'var(--primary)' }}>{account}</strong>
                                <button type="button" className="invoice-copy-btn" onClick={() => handleCopy(account, 'account')}>
                                  {copiedField === 'account' ? <Check size={11} /> : <Copy size={11} />}
                                  {copiedField === 'account' ? 'Đã chép' : 'Chép'}
                                </button>
                              </span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                              <span style={{ color: 'var(--text-muted)' }}>Chủ tài khoản:</span>
                              <strong style={{ textAlign: 'right' }}>{holder}</strong>
                            </div>
                            <div style={{
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px',
                              marginTop: '0.15rem', padding: '0.35rem 0.55rem',
                              backgroundColor: 'var(--bg-card)', borderRadius: '7px',
                              border: '1px solid var(--border-color)', fontSize: '0.78rem'
                            }}>
                              <span style={{ color: 'var(--text-muted)' }}>
                                Nội dung CK: <strong style={{ color: 'var(--text-heading)' }}>{memo}</strong>
                              </span>
                              <button type="button" className="invoice-copy-btn" onClick={() => handleCopy(memo, 'memo')}>
                                {copiedField === 'memo' ? <Check size={11} /> : <Copy size={11} />}
                                {copiedField === 'memo' ? 'Đã chép' : 'Chép'}
                              </button>
                            </div>
                          </div>

                          <div className="invoice-qr-box">
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                              Quét mã VietQR để thanh toán nhanh
                            </span>
                            <img
                              src={`https://img.vietqr.io/image/${encodeURIComponent(bank.toLowerCase())}-${encodeURIComponent(account)}-compact.png?amount=${invoice.totalAmount}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(holder || '')}`}
                              alt="VietQR Code"
                              style={{ width: '138px', height: '138px', objectFit: 'contain', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: 'white', padding: '5px' }}
                            />
                          </div>
                        </>
                      ) : (
                        <p style={{ margin: 0, color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.88rem' }}>
                          Chưa có đủ thông tin ngân hàng. Vui lòng liên hệ {platform ? 'RoomMatch' : 'chủ trọ'}.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div style={{
                      padding: '1.5rem 1.25rem', borderRadius: '12px',
                      backgroundColor: '#d1fae5', color: '#065f46', textAlign: 'center',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem'
                    }}>
                      <CheckCircle size={36} />
                      <strong style={{ fontSize: '1rem' }}>Hóa đơn đã thanh toán thành công</strong>
                      <span style={{ fontSize: '0.86rem' }}>
                        Thời gian: {invoice.paidAt ? new Date(invoice.paidAt).toLocaleString('vi-VN') : '—'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Hành động / Trạng thái cuối cột phải */}
                <div style={{ marginTop: '0.25rem' }}>
                  {onConfirmPayment && !bankBlocked && (invoice.status === 'UNPAID' || invoice.status === 'OVERDUE') && (
                    <button
                      type="button"
                      className="btn"
                      style={{
                        width: '100%', padding: '0.6rem', fontSize: '0.88rem',
                        backgroundColor: '#10b981', color: 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                        borderRadius: '9px', fontWeight: 600, border: 'none', cursor: 'pointer'
                      }}
                      onClick={() => { onConfirmPayment(invoice.id); onClose(); }}
                    >
                      <CheckCircle size={16} /> Tôi đã chuyển khoản
                    </button>
                  )}

                  {invoice.status === 'PENDING_CONFIRM' && (
                    <div style={{
                      padding: '0.6rem 0.8rem', borderRadius: '9px',
                      backgroundColor: '#dbeafe', color: '#1e40af', textAlign: 'center',
                      fontWeight: 500, fontSize: '0.8rem', lineHeight: 1.4
                    }}>
                      ⏳ Đã báo chuyển khoản lúc {invoice.tenantConfirmedAt ? new Date(invoice.tenantConfirmedAt).toLocaleString('vi-VN') : '—'}. Đang chờ {platform ? 'Sàn' : 'chủ trọ'} xác nhận...
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
              Không tìm thấy dữ liệu hóa đơn
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function InvoiceCharges({ invoice }: {
  invoice: {
    roomFee?: number;
    electricityFee?: number;
    electricityIndex?: number;
    waterFee?: number;
    waterIndex?: number;
    internetFee?: number;
    serviceFee?: number;
    depositFee?: number;
    additionalFee?: number;
    viewingDepositCredit?: number;
    tenantCashbackAmount?: number;
    totalAmount: number;
  };
}) {
  const charges: { label: string; amount: number; isCredit?: boolean }[] = [
    { label: 'Tiền phòng', amount: invoice.roomFee || 0 },
    { label: 'Tiền điện' + (invoice.electricityIndex ? ` (${invoice.electricityIndex} kWh)` : ''), amount: invoice.electricityFee || 0 },
    { label: 'Tiền nước' + (invoice.waterIndex ? ` (${invoice.waterIndex} m³)` : ''), amount: invoice.waterFee || 0 },
    { label: 'Tiền Internet', amount: invoice.internetFee || 0 },
    { label: 'Tiền dịch vụ / rác', amount: invoice.serviceFee || 0 },
  ];

  // The API's depositFee is already reduced by the viewing credit.
  const deposit = (invoice.depositFee ?? 0) + (invoice.viewingDepositCredit ?? 0);
  if (deposit > 0) {
    charges.push({ label: 'Tiền cọc hợp đồng', amount: deposit });
  }
  if (invoice.additionalFee && invoice.additionalFee > 0) {
    charges.push({ label: 'Tiền phát sinh', amount: invoice.additionalFee });
  }
  if (invoice.viewingDepositCredit && invoice.viewingDepositCredit > 0) {
    charges.push({ label: 'Khấu trừ cọc xem phòng', amount: -invoice.viewingDepositCredit, isCredit: true });
  }
  if (invoice.tenantCashbackAmount && invoice.tenantCashbackAmount > 0) {
    charges.push({ label: '🎁 Quà dọn phòng RoomMatch', amount: -invoice.tenantCashbackAmount, isCredit: true });
  }

  return (
    <section aria-label="Chi tiết các khoản thu" className="invoice-charges-card">
      <table className="invoice-charges-table">
        <thead>
          <tr>
            <th>Khoản thu</th>
            <th style={{ textAlign: 'right' }}>Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {charges.map((row) => (
            <tr key={row.label}>
              <td style={{ color: row.isCredit ? 'var(--primary)' : undefined, fontWeight: row.isCredit ? 500 : undefined }}>
                {row.label}
              </td>
              <td style={{
                textAlign: 'right',
                fontWeight: row.amount !== 0 ? 600 : 400,
                color: row.isCredit ? 'var(--primary)' : row.amount === 0 ? 'var(--text-muted)' : 'var(--text-heading)'
              }}>
                {row.amount < 0 ? `−${Math.abs(row.amount).toLocaleString('vi-VN')} đ` : `${row.amount.toLocaleString('vi-VN')} đ`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="invoice-charges-total">
        <strong>Tổng cần thanh toán</strong>
        <strong>{invoice.totalAmount?.toLocaleString('vi-VN')} đ</strong>
      </div>
    </section>
  );
}
