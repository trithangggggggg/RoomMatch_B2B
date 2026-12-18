import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { localTime } from '../../components/invoices/EscrowInfo';
import { money } from '../../utils/money';
import type { FirstInvoice } from './SettlementTable';

export type SubmitSettlement = (url: string, message: string, body?: Record<string, unknown>) => Promise<boolean>;

export function byDeadline(a: FirstInvoice, b: FirstInvoice) {
  const deadline = (i: FirstInvoice) => i.payoutStatus === 'DISPUTED' && i.slaDeadlineAt
    ? Date.parse(i.slaDeadlineAt) : Number.MAX_SAFE_INTEGER;
  return deadline(a) - deadline(b);
}

export function DisputeSummary({ items = [], onReview }: { items?: FirstInvoice[]; onReview?: (id: number) => void }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const queue = items.filter(i => i.payoutStatus === 'DISPUTED').sort(byDeadline);
  if (!queue.length) return null;
  const next = queue[0];
  const overdue = queue.filter(i => i.slaDeadlineAt && Date.parse(i.slaDeadlineAt) <= now).length;
  return <div role="status" className={'escrow-queue escrow-warning' + (overdue ? ' escrow-overdue' : '')}>
    <div>
      <strong>{queue.length} tranh chấp kỳ đầu · SLA 72 giờ{overdue > 0 && ' · ' + overdue + ' quá hạn'}</strong>
      <div>Ưu tiên RMHD{next.id} · {next.roomName} · Hạn xử lý {localTime(next.slaDeadlineAt)}</div>
    </div>
    {onReview ? <button className="btn btn-outline btn-sm" onClick={() => onReview(next.id)}>Xử lý ngay</button>
      : <Link to="/admin/wallet">Xem tranh chấp trong ví</Link>}
  </div>;
}

export function EscrowReview({ invoice, busy, submit, onClose, beforeStart }: {
  invoice: FirstInvoice; busy: boolean; submit: SubmitSettlement; onClose: () => void; beforeStart: boolean;
}) {
  const fullOnly = beforeStart || invoice.cancelledBeforeStart;
  const [decision, setDecision] = useState(fullOnly ? 'REFUNDED' : '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [fraud, setFraud] = useState(false);
  const [until, setUntil] = useState('');
  const restrict = decision === 'DISBURSED' && fraud;
  const gross = invoice.totalAmount + invoice.viewingDepositCredit;
  const partial = decision === 'PARTIALLY_REFUNDED';
  const refund = decision === 'REFUNDED' ? gross : partial ? Number(amount) : 0;
  const fee = Math.min(gross - refund, invoice.netPlatformRevenue);
  const payout = gross - refund - fee;
  const validAmount = !partial || (Number.isSafeInteger(refund) && refund > 0 && refund < gross);
  const valid = decision && validAmount && reason.trim() && (!fullOnly || decision === 'REFUNDED') && (!restrict || until)
    && (!invoice.payoutBlocked || payout === 0);

  const record = async () => {
    if (!valid || busy) return;
    const url = '/admin/invoices/' + invoice.id + (beforeStart ? '/refund-before-start' : '/resolve-dispute');
    const body = beforeStart ? { reason: reason.trim() }
      : { decision, reason: reason.trim(), refundAmount: partial ? refund : undefined,
        falseClaimRestrictionThrough: restrict ? until : undefined };
    const msg = 'Xác nhận đã hoàn khách ' + money(refund) + ' và chuyển chủ trọ ' + money(payout)
      + ' cho RMHD' + invoice.id + '?' + (decision === 'REFUNDED' ? ' Hợp đồng sẽ chấm dứt.' : '')
      + (restrict ? ' Khách sẽ bị tạm dừng đặt lịch mới đến hết ngày ' + until + '.' : '');
    if (await submit(url, msg, body)) onClose();
  };

  return <div className="modal-overlay" onClick={() => !busy && onClose()}>
    <div className="modal-content contract-modal-shell" role="dialog" aria-modal="true" aria-labelledby="escrow-title"
      style={{ maxWidth: 590 }} onClick={e => e.stopPropagation()}>
      <div className="modal-header contract-modal-header">
        <h3 id="escrow-title">{fullOnly ? 'Hoàn tiền do hủy trước ngày nhận' : 'Xử lý tranh chấp'} · RMHD{invoice.id}</h3>
        <button type="button" className="close-btn" disabled={busy} aria-label="Đóng" onClick={onClose}><X size={16}/></button>
      </div>
      <form className="contract-modal-body escrow-form" onSubmit={e => { e.preventDefault(); void record(); }}>
        <p><strong>{invoice.roomName}</strong> · Nhận phòng {invoice.contractStartDate?.split('-').reverse().join('/')}<br/>
          Khách thuê {invoice.tenantName} · Chủ trọ {invoice.landlordName}</p>
        {invoice.disputeReason && <div className="escrow-note escrow-warning">
          <strong>Hạn xử lý {localTime(invoice.slaDeadlineAt)}</strong>
          <p>{invoice.disputeReason}</p>
        </div>}
        <p>Sàn đang giữ <strong>{money(gross)}</strong>, gồm {money(invoice.viewingDepositCredit)} cọc giữ phòng.</p>
        {invoice.tenantCashbackAmount > 0 && <p>Đã trừ quà dọn phòng {money(invoice.tenantCashbackAmount)}. Khoản quà không hoàn bằng tiền mặt.</p>}
        {invoice.payoutBlocked && <p className="escrow-note escrow-warning">Tài khoản nhận tiền bị khóa. Không chuyển tiền cho chủ trọ khi chưa đối soát.</p>}
        {fullOnly ? <p>Hoàn toàn bộ tiền kỳ đầu và chấm dứt hợp đồng.</p> :
          <label>Kết quả xác minh
            <select className="input-control" value={decision} onChange={e => setDecision(e.target.value)} required>
              <option value="">Chọn cách xử lý</option>
              <option value="REFUNDED">Hoàn toàn bộ cho khách và chấm dứt hợp đồng</option>
              <option value="PARTIALLY_REFUNDED">Hoàn một phần và thanh toán phần còn lại</option>
              <option value="DISBURSED" disabled={invoice.payoutBlocked}>Giải ngân cho chủ trọ</option>
            </select>
          </label>}
        {partial && <label>Hoàn cho khách (đ)
          <input className="input-control" type="number" min={1} max={gross-1} step={1} value={amount}
            required onChange={e => setAmount(e.target.value)} placeholder="Nhập số tiền nhỏ hơn tổng đang giữ"/>
        </label>}
        {decision === 'DISBURSED' && <>
          <label style={{display:'flex',alignItems:'center'}}>
            <input type="checkbox" style={{ width: 'auto' }} checked={fraud} onChange={e => setFraud(e.target.checked)} />
            Đã xác minh khách cố tình khiếu nại gian dối
          </label>
          {fraud && <label>Tạm dừng quyền đặt lịch mới đến hết ngày
            <input type="date" className="input-control" required value={until} onChange={e => setUntil(e.target.value)}
              min={new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'})} />
          </label>}
        </>}
        <label>Lý do và thông tin đối soát
          <textarea className="input-control" value={reason} onChange={e => setReason(e.target.value)}
            maxLength={1000} required placeholder="Ghi kết quả xác minh, tránh nhập thông tin cá nhân"/>
        </label>
        {decision && validAmount && <div className="escrow-note">
          <div className="escrow-split">
            <span>Hoàn khách<strong>{money(refund)}</strong></span>
            <span>Phí Sàn ròng<strong>{money(fee)}</strong></span>
            <span>Trả chủ trọ<strong>{money(payout)}</strong></span>
          </div>
          {payout > 0 && <p>{invoice.landlordBankName} · {invoice.landlordBankAccount} · {invoice.landlordBankAccountName}</p>}
        </div>}
        <small>Đối chiếu tài khoản người nhận và chuyển tiền qua ngân hàng trước khi xác nhận. Thao tác này chỉ ghi nhận kết quả.</small>
        <button className="btn btn-primary" disabled={!valid || busy}>Xác nhận đã chuyển tiền</button>
      </form>
    </div>
  </div>;
}
