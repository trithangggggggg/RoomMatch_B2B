import { money } from '../../utils/money';
import { useState } from 'react';
import { X, Landmark, CheckCircle, Copy, Check, ShieldAlert } from 'lucide-react';
import { TableSearch } from '../../components/common/TableControls';
import { payoutLabels, localTime, type EscrowFields } from '../../components/invoices/EscrowInfo';
import { byDeadline, type SubmitSettlement } from './EscrowReview';

export type FirstInvoice = EscrowFields & {
  viewingRequestId?:number; contractId:number; roomName:string; tenantName:string; landlordName:string;
  totalAmount:number; viewingDepositCredit:number; platformCommissionRate:number;
  platformCommissionAmount:number; landlordPayoutAmount:number;
  tenantCashbackAmount:number; netPlatformRevenue:number;
  landlordBankName:string; landlordBankAccount:string; landlordBankAccountName:string;
};

const statuses:Record<string,string> = {
  UNPAID:'Chưa thanh toán', OVERDUE:'Quá hạn', PENDING_CONFIRM:'Khách báo đã chuyển',
  CANCELLED:'Đã hủy', ...payoutLabels,
};

const bankNamesMap: Record<string, string> = {
  mb: 'MBBank',
  vcb: 'Vietcombank',
  tcb: 'Techcombank',
  acb: 'ACB',
  bidv: 'BIDV',
  vietinbank: 'VietinBank',
  tpb: 'TPBank',
  vpbank: 'VPBank',
  sacombank: 'Sacombank',
  vib: 'VIB',
  shb: 'SHB',
  hdb: 'HDBank',
  ocb: 'OCB',
};

const state = (i:FirstInvoice)=>i.status==='PAID'?i.payoutStatus:i.status;

export function SettlementTable({items,busy,submit,onReview}:{
  items:FirstInvoice[];busy:boolean;submit:SubmitSettlement;onReview:(id:number,beforeStart:boolean)=>void;
}) {
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('');
  const [selected,setSelected] = useState<number>();
  const [copied,setCopied] = useState<'account' | 'memo' | null>(null);
  const payout = items.find(i=>i.id===selected && !i.payoutBlocked && state(i)==='READY_FOR_DISBURSEMENT');
  const matches = items.filter(i=>(!filter || state(i)===filter) &&
    ['RMHD'+i.id,i.roomName,i.tenantName,i.landlordName].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort(byDeadline);

  const handleCopy = (val: string, field: 'account' | 'memo') => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(field);
    setTimeout(() => setCopied(prev => (prev === field ? null : prev)), 1800);
  };

  return <section>
    <TableSearch query={query} onQuery={setQuery} placeholder="Mã RMHD, phòng, khách thuê, chủ trọ…"
      filter={filter} onFilter={setFilter} label="Tất cả trạng thái" options={statuses}/>
    <div className="table-container"><table className="portal-table">
      <thead><tr>{['Hóa đơn · Hợp đồng','Khách thuê','Chủ trọ','Khách đóng','Cọc gộp','Hoa hồng','Trả chủ trọ','Trạng thái','Đối soát'].map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{matches.map(i=><tr key={i.id}>
        <td data-mobile="title">RMHD{i.id} · #{i.contractId}<br/>{i.roomName}</td><td data-label="Khách thuê">{i.tenantName}</td><td data-label="Chủ trọ">{i.landlordName}</td>
        <td data-label="Khách đóng">{money(i.totalAmount)}</td><td data-label="Cọc gộp">{money(i.viewingDepositCredit)}</td>
        <td data-label="Hoa hồng">{money(i.platformCommissionAmount)}{!i.refundAmount && !i.cancelledBeforeStart && i.status!=='CANCELLED' && ' ('+Math.round(i.platformCommissionRate*100)+'%)'}
          {i.tenantCashbackAmount > 0 && <>
            <div>Quà {money(i.tenantCashbackAmount)}{(i.cancelledBeforeStart || i.status === 'CANCELLED' || i.payoutStatus === 'REFUNDED') && ' (đã hủy)'}</div>
            <strong>Ròng {money(i.netPlatformRevenue)}</strong>
          </>}
        </td>
        <td data-label="Trả chủ trọ"><strong>{money(i.landlordPayoutAmount)}</strong></td>
        <td data-mobile="state">{statuses[state(i)]}
          {state(i)==='DISPUTED' && <div className={'escrow-note escrow-warning' + (Date.parse(i.slaDeadlineAt ?? '') <= Date.now() ? ' escrow-overdue' : '')}>
            <strong>Hạn {localTime(i.slaDeadlineAt)}</strong>{i.cancelledBeforeStart && 'Phải hoàn 100%'}
          </div>}
          {state(i)==='WAITING_CHECKIN' && <div>Mở khóa {localTime(i.disbursementUnlockAt)}</div>}
          {!!i.refundAmount && <div>Hoàn khách {money(i.refundAmount)}</div>}
          {i.settlementNote && <details style={{maxWidth:240,whiteSpace:'normal',overflowWrap:'anywhere'}}><summary>Đối soát</summary>{i.settlementNote}</details>}
        </td>
        <td data-mobile="actions"><div className="escrow-actions">
          {i.payoutBlocked && ['WAITING_CHECKIN','READY_FOR_DISBURSEMENT','DISPUTED'].includes(state(i)) &&
            <strong style={{color:'var(--danger)'}}>Tạm dừng chuyển tiền cho chủ trọ. Cần kiểm tra định danh và STK.</strong>}
          {state(i)==='READY_FOR_DISBURSEMENT' && !i.payoutBlocked && <button className="btn btn-primary" disabled={busy} onClick={()=>setSelected(i.id)}>Giải ngân cho Chủ trọ</button>}
          {state(i)==='DISPUTED' && <button className="btn btn-primary" disabled={busy} onClick={()=>onReview(i.id,false)}>Xử lý tranh chấp</button>}
          {i.canRefundBeforeStart && !i.cancelledBeforeStart && <button className="btn btn-outline" disabled={busy} onClick={()=>onReview(i.id,true)}>Hủy và hoàn 100% trước ngày nhận</button>}
          {['UNPAID','OVERDUE','PENDING_CONFIRM'].includes(i.status) && <button className="btn btn-primary" disabled={busy}
            onClick={()=>submit('/admin/invoices/'+i.id+'/confirm-platform-payment','Đã kiểm tra tài khoản Sàn nhận đủ '+money(i.totalAmount)+' cho RMHD'+i.id+'?')}>Xác nhận đã nhận tiền</button>}
        </div></td>
      </tr>)}</tbody>
    </table>{!matches.length && <p className="empty-state">Không có hóa đơn kỳ đầu phù hợp.</p>}</div>

    {payout && (() => {
      const memo = 'GIAINGAN HD' + payout.id;
      const bankLabel = bankNamesMap[payout.landlordBankName?.toLowerCase()] || payout.landlordBankName;
      const hasBank = Boolean(payout.landlordBankName && payout.landlordBankAccount && payout.landlordBankAccountName);

      return (
        <div className="modal-overlay" onClick={() => !busy && setSelected(undefined)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Giải ngân"
            className="modal-content contract-modal-shell"
            style={{ width: 'min(95vw, 760px)', maxWidth: '760px' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header contract-modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.05rem' }}>
                <Landmark size={18} style={{ color: 'var(--primary)' }} />
                Giải ngân cho Chủ trọ · RMHD{payout.id}
              </h3>
              <button type="button" disabled={busy} className="close-btn" aria-label="Đóng" onClick={() => setSelected(undefined)}>
                <X size={16} />
              </button>
            </div>

            <div className="contract-modal-body" style={{ padding: '16px 20px 18px' }}>
              <div className="invoice-modal-grid" style={{ gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)', gap: '1.1rem' }}>
                {/* Cột trái: Thông tin giải ngân */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '12px',
                    background: 'var(--primary-light)',
                    border: '1px solid color-mix(in srgb, var(--primary) 24%, var(--border-color))'
                  }}>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Số tiền thực chuyển cho Chủ trọ</div>
                    <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--primary)', marginTop: '2px' }}>
                      {money(payout.landlordPayoutAmount)}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Khách đóng {money(payout.totalAmount)} + Cọc gộp {money(payout.viewingDepositCredit)} − Phí ròng {money(payout.netPlatformRevenue)}
                      {payout.tenantCashbackAmount > 0 && <div>Phí Sàn {money(payout.platformCommissionAmount)} − Quà dọn phòng {money(payout.tenantCashbackAmount)}</div>}
                    </div>
                  </div>

                  <div className="invoice-bank-card" style={{ gap: '0.45rem' }}>
                    <div style={{ fontSize: '0.82rem', display: 'grid', gap: '0.38rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Chủ trọ:</span>
                        <strong style={{ textAlign: 'right' }}>{payout.landlordName}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Phòng:</span>
                        <strong style={{ textAlign: 'right' }}>{payout.roomName}</strong>
                      </div>
                      {hasBank && (
                        <>
                          <hr style={{ border: 0, borderTop: '1px solid var(--border-color)', margin: '2px 0' }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Ngân hàng:</span>
                            <strong>{bankLabel}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Số tài khoản:</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <strong style={{ color: 'var(--primary)', letterSpacing: '0.5px' }}>{payout.landlordBankAccount}</strong>
                              <button type="button" className="invoice-copy-btn" onClick={() => handleCopy(payout.landlordBankAccount, 'account')}>
                                {copied === 'account' ? <Check size={11} /> : <Copy size={11} />}
                                {copied === 'account' ? 'Đã chép' : 'Chép'}
                              </button>
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Chủ tài khoản:</span>
                            <strong>{payout.landlordBankAccountName}</strong>
                          </div>
                          <div style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px',
                            marginTop: '2px', padding: '0.4rem 0.6rem',
                            background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px'
                          }}>
                            <span style={{ color: 'var(--text-muted)' }}>
                              Nội dung CK: <strong style={{ color: 'var(--text-heading)' }}>{memo}</strong>
                            </span>
                            <button type="button" className="invoice-copy-btn" onClick={() => handleCopy(memo, 'memo')}>
                              {copied === 'memo' ? <Check size={11} /> : <Copy size={11} />}
                              {copied === 'memo' ? 'Đã chép' : 'Chép'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{
                    display: 'flex', alignItems: 'flex-start', gap: '8px',
                    padding: '0.6rem 0.75rem', borderRadius: '9px',
                    background: 'var(--warning-light)', color: '#92400e',
                    fontSize: '0.78rem', lineHeight: 1.4
                  }}>
                    <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>Kiểm tra kỹ tên người nhận và số tiền trên App Ngân hàng. Chỉ bấm xác nhận sau khi chuyển khoản thành công.</span>
                  </div>
                </div>

                {/* Cột phải: VietQR & Nút hành động */}
                <div className="invoice-modal-pane invoice-modal-pane--right" style={{ paddingLeft: '1rem' }}>
                  {hasBank ? (
                    <>
                      <div className="invoice-qr-box" style={{ flex: 1, justifyContent: 'center', padding: '0.75rem' }}>
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                          Quét mã VietQR để giải ngân
                        </span>
                        <img
                          alt="VietQR giải ngân cho chủ trọ"
                          style={{
                            width: '190px',
                            height: '190px',
                            objectFit: 'contain',
                            borderRadius: '10px',
                            border: '1px solid var(--border-color)',
                            backgroundColor: '#ffffff',
                            padding: '6px'
                          }}
                          src={'https://img.vietqr.io/image/' + encodeURIComponent(payout.landlordBankName.toLowerCase()) + '-' + encodeURIComponent(payout.landlordBankAccount) + '-compact.png?' +
                            new URLSearchParams({ amount: String(payout.landlordPayoutAmount), addInfo: memo, accountName: payout.landlordBankAccountName })}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ width: '100%', justifyContent: 'center', gap: '6px' }}
                          disabled={busy}
                          onClick={async () => {
                            if (await submit('/admin/invoices/' + payout.id + '/disburse-landlord', 'Đã chuyển ' + money(payout.landlordPayoutAmount) + ' cho ' + payout.landlordBankAccountName + '?')) {
                              setSelected(undefined);
                            }
                          }}
                        >
                          <CheckCircle size={16} /> Xác nhận đã giải ngân
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ width: '100%', justifyContent: 'center' }}
                          disabled={busy}
                          onClick={() => setSelected(undefined)}
                        >
                          Đóng
                        </button>
                      </div>
                    </>
                  ) : (
                    <div style={{
                      flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      textAlign: 'center', padding: '1.25rem', borderRadius: '12px',
                      border: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '0.86rem'
                    }}>
                      Chủ trọ chưa cập nhật đủ thông tin ngân hàng trong hồ sơ.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    })()}
  </section>;
}
