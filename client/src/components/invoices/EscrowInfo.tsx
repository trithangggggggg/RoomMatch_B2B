import { DisputeDialog } from '../modals/DisputeDialog';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Swal from 'sweetalert2';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { money } from '../../utils/money';
import './Escrow.css';

export const payoutLabels: Record<string, string> = {
  WAITING_CHECKIN: 'Sàn giữ tiền chờ nhận phòng',
  READY_FOR_DISBURSEMENT: 'Đủ điều kiện giải ngân',
  DISPUTED: 'Đang giữ tiền do tranh chấp',
  DISBURSED: 'Đã giải ngân',
  REFUNDED: 'Đã hoàn toàn bộ',
  PARTIALLY_REFUNDED: 'Đã hoàn một phần',
};

export interface EscrowFields {
  id: number;
  status: string;
  payoutStatus: string;
  contractId?: number;
  totalAmount?: number;
  viewingDepositCredit?: number;
  payoutBlocked?: boolean;
  contractStartDate?: string;
  earlyPaymentWarning?: boolean;
  disbursementUnlockAt?: string;
  slaDeadlineAt?: string;
  disputeReason?: string;
  settlementNote?: string;
  cancelledBeforeStart?: boolean;
  canRefundBeforeStart?: boolean;
  refundAmount?: number;
}

export function localTime(value?: string) {
  return value ? new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short',
  }) : '—';
}

export function EscrowInfo({ invoice, detail = false }: {invoice: EscrowFields; detail?: boolean}) {
  if (invoice.status === 'CANCELLED') return null;
  if (invoice.status !== 'PAID') return invoice.earlyPaymentWarning
    ? <div className="escrow-note escrow-warning">Nhận phòng ngày {invoice.contractStartDate?.split('-').reverse().join('/')}.
      Nên thanh toán kỳ đầu trong vòng 14 ngày trước khi nhận phòng.</div> : null;
  const disputed = invoice.payoutStatus === 'DISPUTED';
  return <div className={'escrow-note' + (disputed ? ' escrow-warning' : '')}>
    <strong>{payoutLabels[invoice.payoutStatus]}</strong>
    {invoice.payoutStatus === 'WAITING_CHECKIN' && <>
      <span>Tự mở khóa lúc {localTime(invoice.disbursementUnlockAt)} nếu không có khiếu nại.</span>
      {detail && <span>Chỉ xác nhận khi đã nhận phòng. Sau khi mở khóa, bạn không thể yêu cầu giữ tiền.</span>}
    </>}
    {disputed && <>
      {invoice.cancelledBeforeStart && <strong>Chủ trọ hủy trước ngày nhận phòng. Chờ hoàn 100%.</strong>}
      <span>Hạn xử lý {localTime(invoice.slaDeadlineAt)}</span>
      {detail && <span>{invoice.disputeReason}</span>}
    </>}
    {!!invoice.refundAmount && <span>Đã hoàn khách {money(invoice.refundAmount)}</span>}
    {detail && invoice.settlementNote && <span>{invoice.settlementNote}</span>}
  </div>;
}

export function TenantEscrowActions({ invoice, onDone }: {invoice: EscrowFields; onDone?: () => void}) {
  const { showToast } = useAuth();
  const queries = useQueryClient();
  const [disputing, setDisputing] = useState(false);
  const [busy, setBusy] = useState(false);
  if (invoice.status !== 'PAID' || invoice.payoutStatus !== 'WAITING_CHECKIN') return null;
  const deadline = Date.parse(invoice.disbursementUnlockAt ?? '');
  if (deadline <= Date.now()) return <small>Đã đến hạn mở khóa. Đang cập nhật…</small>;

  const act = async () => {
    const common = { showCancelButton: true, cancelButtonText: 'Quay lại', focusCancel: true };
    const result = await Swal.fire({
      ...common, title: 'Bạn đã nhận phòng đúng mô tả?', icon: 'question',
      text: 'Xác nhận sẽ mở khóa tiền cho chủ trọ ngay. Bạn sẽ không thể yêu cầu giữ tiền sau bước này.',
      confirmButtonText: 'Đã nhận phòng, mở khóa tiền',
    });
    if (!result.isConfirmed) return;
    setBusy(true);
    try {
      await api.put('/v1/invoices/' + invoice.id + '/check-in', {});
      showToast('Đã xác nhận nhận phòng.', 'success');
      onDone?.();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể cập nhật hóa đơn.', 'error');
      await queries.invalidateQueries({queryKey: ['portal', 'invoices']});
      if (err.response?.status === 409) onDone?.();
    } finally { setBusy(false); }
  };
  return <div className="escrow-actions">
    <button className="btn btn-primary btn-sm" disabled={busy} onClick={act}>Xác nhận đã nhận phòng &amp; đúng mô tả</button>
    <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => setDisputing(true)}>Khiếu nại / Giữ tiền cọc</button>
    {disputing && <DisputeDialog title="Khiếu nại và giữ tiền cọc"
      context={'Hóa đơn RMHD' + invoice.id + (invoice.contractId ? ' · Hợp đồng #' + invoice.contractId : '')}
      explanation={'Sàn sẽ tạm dừng giải ngân' + (invoice.totalAmount != null ? ' ' + money(invoice.totalAmount + (invoice.viewingDepositCredit || 0)) : '') + ' và xem xét trong 72 giờ. Hãy mô tả vấn đề khi nhận phòng.'}
      close={() => setDisputing(false)} send={async reason => {
        try {
          await api.put('/v1/invoices/' + invoice.id + '/dispute', { reason });
          showToast('Đã giữ tiền và gửi khiếu nại đến Sàn.', 'success');
          onDone?.();
        } finally { await queries.invalidateQueries({ queryKey: ['portal', 'invoices'] }); }
      }}/>}
  </div>;
}
