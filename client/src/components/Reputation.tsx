import { Award } from 'lucide-react';
import { usePortalQuery } from '../hooks/usePortalQuery';
import './Reputation.css';

const events: Record<string, string> = {
  ESCROW_DISBURSED: 'Đã giải ngân kỳ đầu', FIVE_STAR: 'Đánh giá 5 sao',
  CANCELLED_VIEWING: 'Hủy lịch đã cọc', VERIFIED_MISMATCH: 'Phòng sai mô tả đã xác minh',
  OFF_PLATFORM: 'Vi phạm giao dịch ngoài sàn', EARLY_TERMINATION: 'Hủy trước ngày nhận phòng',
  MONTHLY_RECOVERY: 'Phục hồi hằng tháng',
};

interface Summary {
  score: number;
  history: { event:string; delta:number; scoreAfter:number; occurredAt:string }[];
}

export function useReputation(ownerId?: number) {
  return usePortalQuery<Summary>('reputation', ownerId ? '/admin/users/'+ownerId+'/reputation' : '/v1/landlord/reputation');
}

export function TrustBadge({score}: {score?:number}) {
  return score != null && score >= 90 ? <span className="trust-badge" title={'Điểm uy tín '+score+'/100'}>
    <Award size={15} aria-hidden /> Chủ trọ uy tín
  </span> : null;
}

export function ReputationPanel({ownerId}: {ownerId?:number}) {
  const {data} = useReputation(ownerId);
  if (!data || !Array.isArray(data.history) || !Number.isFinite(data.score)) return null;
  const {score, history} = data;
  const tier = score >= 90 ? 'Uy tín' : score >= 70 ? 'Tiêu chuẩn' : score >= 40 ? 'Cần cải thiện' : 'Rủi ro';
  const message = score >= 90 ? 'Giảm 2 điểm phần trăm phí Sàn khi ký hợp đồng mới.'
    : score >= 70 ? 'Từ 90 điểm, chủ trọ được huy hiệu vàng và giảm phí Sàn.'
    : score >= 40 ? 'Tin đăng chưa được cộng điểm ưu tiên.' : 'Tạm dừng đăng tin mới để Admin rà soát.';
  return <section className="trust-panel" aria-label="Điểm uy tín chủ trọ">
    <div className="trust-summary">
      <strong>Điểm uy tín · {score}/100</strong>
      {score >= 90 ? <TrustBadge score={score} /> : <span>{tier}</span>}
      <meter min={0} max={100} low={40} high={90} optimum={100} value={score}>{score}</meter>
    </div>
    <p>{message}</p>
    <details>
      <summary>Quy tắc và lịch sử điểm</summary>
      <p>Giải ngân kỳ đầu +5, đánh giá 5 sao sau giải ngân +2. Mỗi loại chỉ tính một lần cho mỗi khách trong 12 tháng, tổng thưởng tối đa 15 điểm/tháng.</p>
      <p>Chủ trọ có phòng hoạt động và không vi phạm trong tháng được phục hồi 2 điểm, tối đa 80.</p>
      {!history.length && <p>Chưa có thay đổi điểm.</p>}
      {history.map((entry, n) => <div className="trust-event" key={n}>
        <time>{new Date(entry.occurredAt).toLocaleDateString('vi-VN')}</time>
        <span>{events[entry.event] ?? entry.event}</span>
        <strong>{entry.delta > 0 && '+'}{entry.delta} → {entry.scoreAfter}</strong>
      </div>)}
    </details>
  </section>;
}
