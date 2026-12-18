import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ChevronLeft, ChevronRight, ExternalLink, Images, ShieldAlert } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../apis/axiosClient';
import { useAuth } from '../store/AuthContext';
import { ViewingFeedbackModal } from '../components/modals/ViewingFeedbackModal';
import { TableSkeleton } from '../components/skeleton/TableSkeleton';
import type { PortalPage } from '../hooks/usePortalQuery';
import './LeakageAlerts.css';

const labels = {
  OPEN: 'Mới tiếp nhận',
  APPEAL_PENDING: 'Chờ kháng nghị',
  INVESTIGATING: 'Đang xác minh',
  CONFIRMED_VIOLATION: 'Đã xác nhận vi phạm',
  FALSE_POSITIVE: 'Không vi phạm',
};
const triggers = {
  TENANT_REPORTED_OFF_PLATFORM: 'Khách báo bị ép giao dịch ngoài sàn',
  ROOM_HIDDEN_AFTER_VIEWING: 'Phòng bị ẩn sau khi xem',
  POSITIVE_VIEWING_THEN_HIDDEN: 'Phòng bị ẩn sau phản hồi tích cực',
};
const severity = { MEDIUM: 'Trung bình', HIGH: 'Cao', CRITICAL: 'Nghiêm trọng' };
type Status = keyof typeof labels;
type Decision = 'CONFIRMED_VIOLATION' | 'FALSE_POSITIVE';
interface Alert {
  id: number;
  rentalRequestId: number;
  roomName: string;
  landlordName: string;
  tenantName: string | null;
  status: Status;
  triggerType: keyof typeof triggers;
  severity: keyof typeof severity;
  createdAt: string;
  appealDeadlineAt: string | null;
  resolvedAt: string | null;
  evidenceNote: string | null;
  evidenceCount: number;
  landlordAppealNote: string | null;
  adminNote: string | null;
  depositStatus: string;
  depositAmount: number;
  depositCredited: boolean;
  canAppeal: boolean;
  canResolve: boolean;
}
interface SignedImage { url: string; appeal: boolean; expiresAt: string }

const time = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const amount = (a: Alert) => a.depositAmount.toLocaleString('vi-VN') + ' đ';
const failure = (err: unknown) => (isAxiosError(err) && err.response?.data?.message) || 'Thao tác không thành công. Vui lòng thử lại.';

function Evidence({ item }: { item: Alert }) {
  const { showToast } = useAuth();
  const [links, setLinks] = useState<SignedImage[]>([]);
  const [loading, setLoading] = useState(false);
  async function getLinks() {
    setLoading(true);
    try {
      const response = await api.get<SignedImage[]>(`/v1/admin/leakage-alerts/${item.id}/signed-urls`);
      setLinks(response.data);
    } catch (err) {
      showToast(failure(err), 'error');
    } finally {
      setLoading(false);
    }
  }
  return <div className="leakage-actions">
    <button className="btn btn-outline btn-sm" onClick={getLinks} disabled={loading}>
      <Images size={16} /> {links.length ? 'Cấp lại liên kết' : `Xem ${item.evidenceCount} ảnh`}
    </button>
    {links.map((image, index) =>
      <a key={index} href={image.url} target="_blank" rel="noreferrer">
        {image.appeal ? 'Chủ trọ' : 'Khách'} · Ảnh {index + 1} <ExternalLink size={13} />
      </a>
    )}
    {links.length > 0 && <small>Liên kết riêng hết hạn lúc {time(links[0].expiresAt)}.</small>}
  </div>;
}

export default function LeakageAlerts() {
  const { user, showToast } = useAuth();
  const admin = user?.role === 'ADMIN';
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [appeal, setAppeal] = useState<Alert | null>(null);
  const [busy, setBusy] = useState(false);
  const base = `/v1/${admin ? 'admin' : 'landlord'}/leakage-alerts`;
  const query = useQuery({
    queryKey: ['leakage-alerts', user?.id, base, page, status],
    queryFn: ({ signal }) => api.get<PortalPage<Alert>>(base, { signal, params: { page, status: status || undefined } }).then(r => r.data),
    staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: true, refetchInterval: 60000,
  });

  async function review(item: Alert, decision?: Decision) {
    const violation = decision === 'CONFIRMED_VIOLATION';
    const refund = item.depositAmount === 0 ? 'Lịch miễn phí, chỉ ghi nhận vi phạm.' : item.depositStatus === 'REFUNDED'
      ? 'Cọc đã được hoàn. Không chuyển tiền thêm.'
      : `Xác nhận bạn đã chuyển hoàn ${amount(item)} cho khách của lịch LH${item.rentalRequestId}. Thao tác này ghi nhận hoàn cọc trong ví.`;
    const result = await Swal.fire({
      title: !decision ? 'Mở kháng nghị 48 giờ?' : violation ? 'Xác nhận vi phạm?' : 'Kết luận không vi phạm?',
      text: !decision ? 'Chủ trọ sẽ nhận thông báo và có 48 giờ để giải trình.' : violation ? refund : 'Giữ nguyên trạng thái cọc của lịch hẹn này.',
      input: decision ? 'textarea' : undefined, inputPlaceholder: 'Ghi chú xác minh nội bộ',
      inputAttributes: { maxlength: '3000' },
      icon: violation ? 'warning' : 'question', showCancelButton: true,
      confirmButtonText: 'Xác nhận', cancelButtonText: 'Hủy', focusCancel: violation,
    });
    if (!result.isConfirmed) return;
    setBusy(true);
    try {
      if (decision) await api.put(`${base}/${item.id}/resolve`, { status: decision, adminNote: result.value });
      else await api.put(`${base}/${item.id}/open-appeal`);
      showToast(decision ? 'Đã lưu kết luận.' : 'Đã mở kháng nghị và thông báo cho chủ trọ.', 'success');
    } catch (err) {
      showToast(failure(err), 'error');
    } finally {
      await query.refetch();
      setBusy(false);
    }
  }

  const rows = query.data?.content ?? [];
  const pages = query.data?.totalPages ?? 0;
  return (
    <div className="leakage-page">
      <header className="portal-title-row">
        <h2>{admin ? 'Cảnh báo né sàn' : 'Kháng nghị giao dịch ngoài sàn'}</h2>
        {admin && <select className="input-control" aria-label="Trạng thái cảnh báo" value={status}
          onChange={event => { setStatus(event.target.value); setPage(0); }}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>}
      </header>
      {query.isPending ? <TableSkeleton /> : query.isError ? (
        <button className="btn btn-outline" onClick={() => void query.refetch()}>Không tải được dữ liệu. Thử lại</button>
      ) : !rows.length && <div className="empty-state">{admin ? 'Không có cảnh báo phù hợp.' : 'Bạn chưa có yêu cầu giải trình.'}</div>}
      {rows.map(item => {
        const expired = item.status === 'APPEAL_PENDING' && item.canResolve;
        const refunded = item.depositStatus === 'REFUNDED';
        const canRefund = item.depositAmount === 0 || refunded || (item.depositStatus === 'DEPOSIT_CONFIRMED' && !item.depositCredited);
        return (
          <article className="leakage-card" key={item.id}>
            <div className="leakage-row">
              <strong>#{item.id} · {item.roomName}</strong>
              <span className="leakage-state">{expired ? 'Đã hết hạn kháng nghị' : labels[item.status]}</span>
            </div>
            <small>LH{item.rentalRequestId} · {time(item.createdAt)}
              {admin && ` · Chủ trọ ${item.landlordName} · Khách ${item.tenantName}`}
            </small>
            <div className="leakage-row">
              <span><ShieldAlert size={16} /> {triggers[item.triggerType]}</span>
              {admin && <strong>{severity[item.severity]}</strong>}
            </div>
            {admin && item.evidenceNote && <p><b>Phản ánh của khách</b>{item.evidenceNote}</p>}
            {item.appealDeadlineAt && <small>Hạn gửi giải trình · {time(item.appealDeadlineAt)}</small>}
            {item.landlordAppealNote && <p><b>Giải trình của chủ trọ</b>{item.landlordAppealNote}</p>}
            {admin && item.evidenceCount > 0 && <Evidence key={item.evidenceCount} item={item} />}
            {admin && item.adminNote && <p><b>Ghi chú của Admin</b>{item.adminNote}</p>}
            {item.resolvedAt && <small>Đã kết luận lúc {time(item.resolvedAt)}</small>}
            {admin && <div className="leakage-actions">
              {item.status === 'OPEN' && <button className="btn btn-primary" disabled={busy} onClick={() => review(item)}>Mở kháng nghị 48 giờ</button>}
              {item.canResolve && <>
                <button className="btn btn-outline" disabled={busy} onClick={() => review(item, 'FALSE_POSITIVE')}>Không vi phạm</button>
                <button className="btn btn-danger" disabled={busy || !canRefund} onClick={() => review(item, 'CONFIRMED_VIOLATION')}>
                  {item.depositAmount === 0 ? 'Xác nhận vi phạm' : refunded ? 'Xác nhận vi phạm (đã hoàn cọc)' : `Vi phạm và hoàn ${amount(item)}`}
                </button>
                {!canRefund && <small>Cọc đã được khấu trừ hoặc giải ngân. Cần đối soát trước khi hoàn.</small>}
              </>}
            </div>}
            {!admin && item.canAppeal && <button className="btn btn-primary" onClick={() => setAppeal(item)}>Gửi kháng nghị</button>}
          </article>
        );
      })}
      {(pages > 1 || page > 0) && <nav className="leakage-actions" aria-label="Trang cảnh báo">
        <button className="btn btn-outline" disabled={!page} aria-label="Trang trước" onClick={() => setPage(page - 1)}><ChevronLeft /></button>
        Trang {page + 1} / {Math.max(pages, page + 1)}
        <button className="btn btn-outline" disabled={page + 1 >= pages} aria-label="Trang sau" onClick={() => setPage(page + 1)}><ChevronRight /></button>
      </nav>}
      {appeal && <ViewingFeedbackModal id={appeal.id} roomName={appeal.roomName} appeal
        onClose={() => setAppeal(null)} onSent={() => { setAppeal(null); void query.refetch(); }} />}
    </div>
  );
}
