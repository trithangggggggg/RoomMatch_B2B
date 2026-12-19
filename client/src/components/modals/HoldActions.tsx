import { useState } from 'react';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { FormDialog } from './FormDialog';

export interface HoldInfo {
  id: number;
  room: { roomName: string };
  status: string;
  holdStage?: 'VIEWING' | 'INTERESTED' | 'PAYMENT_DUE' | 'VERIFYING' | 'SIGNING' | 'REVIEW' | 'CREDITED';
  viewingAt?: string;
  stageDeadline?: string;
  depositAmount?: number;
  viewingDeposit?: number;
  landlordCancelledAt?: string;
  postViewingFeedback?: string;
}

const labels = {
  VIEWING: 'Xem miễn phí', INTERESTED: 'Chờ duyệt giữ phòng', PAYMENT_DUE: 'Chờ chuyển cọc',
  VERIFYING: 'Đang đối soát', SIGNING: 'Chờ ký hợp đồng', REVIEW: 'Sàn đang xem xét', CREDITED: 'Đã trừ cọc kỳ đầu',
};

export function HoldSummary({ item }: { item: HoldInfo }) {
  if (!item.holdStage || !['PENDING', 'ACCEPTED', 'DEPOSIT_SUBMITTED', 'DEPOSIT_CONFIRMED'].includes(item.status)) return null;
  const deadline = item.stageDeadline && new Date(item.stageDeadline).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  return <div style={{ fontSize: '0.8rem', lineHeight: 1.5, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
    <strong>{item.landlordCancelledAt ? 'Đã hủy · Chờ hoàn cọc' : item.status === 'PENDING' && item.holdStage === 'INTERESTED' ? 'Đặt ngay · Chờ duyệt' : labels[item.holdStage]}</strong>
    {item.depositAmount != null && <> · {item.depositAmount.toLocaleString('vi-VN')} đ</>}
    {deadline && <div>{item.status === 'PENDING' ? 'Duyệt trước' : 'Hạn'} {deadline} (VN)</div>}
  </div>;
}

const actions = {
  INTEREST: ['Tôi muốn thuê', 'Bạn xác nhận đã xem phòng và muốn thuê. Khi chủ trọ duyệt, bạn có 30 phút để chuyển cọc.'],
  DECLINE: ['Kết thúc lịch', 'Bạn sẽ đóng lịch này miễn phí. Bạn có thể đặt lịch mới nếu phòng còn trống.'],
  RESCHEDULE: ['Hẹn lại', 'Chọn giờ mới theo giờ Việt Nam. Lịch cần chủ trọ duyệt lại.'],
  APPROVE: ['Duyệt giữ phòng', 'Chỉ khách này được chuyển cọc trong 30 phút. Sau khi xác nhận tiền, hai bên có 24 giờ để ký hợp đồng.'],
  REJECT: ['Từ chối giữ phòng', 'Khách sẽ nhận thông báo từ chối và lịch này sẽ đóng.'],
  REQUEST_REVIEW: ['Đề nghị hoàn cọc', 'Việc ký sẽ tạm dừng. Gửi biên lai và thỏa thuận cho Sàn kèm mã lịch để được xem xét.'],
  NOT_RECEIVED: ['Chưa nhận tiền', 'Chỉ xác nhận sau khi kiểm tra sao kê, biên lai và chắc chắn chưa nhận tiền. Lượt giữ phòng sẽ đóng và khách được thông báo.'],
  RESUME: ['Gia hạn ký', 'Sau khi xác minh hai bên đồng ý tiếp tục, cho phép ký trong 24 giờ tiếp theo.'],
};
type Action = keyof typeof actions;

type Props = {
  item: HoldInfo;
  role: 'TENANT' | 'LANDLORD' | 'ADMIN';
  refresh: () => void;
  now?: number;
  report?: () => void;
};

export function HoldActions({ item, role, refresh, now = 0, report }: Props) {
  const [action, setAction] = useState<Action>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useAuth();
  if (!item.holdStage || item.landlordCancelledAt) return null;
  const viewed = !!item.viewingAt && Date.parse(item.viewingAt) <= now;
  const button = (key: Action, primary = false, label = actions[key][0]) =>
    <button type="button" className={primary ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}
      onClick={() => { setAction(key); setError(''); }}>{label}</button>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy) return;
    const time = new FormData(event.currentTarget).get('time');
    setBusy(true);
    try {
      await api.put(`/rental-requests/${item.id}/hold`, null, { params: { action, time } });
      setAction(undefined);
      showToast('Đã cập nhật lịch LH' + item.id, 'success');
      refresh();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || 'Chưa cập nhật được lịch. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <>
    {(item.status === 'ACCEPTED' || (item.status === 'PENDING' && role === 'LANDLORD')) && <>
      {role === 'LANDLORD' && item.holdStage === 'INTERESTED' && <>
        {button('APPROVE', true)}{button('REJECT')}
      </>}
      {role === 'TENANT' && item.holdStage === 'VIEWING' && <>
        {viewed && !item.postViewingFeedback && button('INTEREST', true)}
        {!item.postViewingFeedback && button('RESCHEDULE')}
        {button('DECLINE', false, viewed ? 'Không phù hợp' : 'Hủy lịch')}
        {viewed && !item.postViewingFeedback && <button className="btn btn-outline btn-sm" onClick={report}>Báo cáo vấn đề</button>}
      </>}
      {role === 'TENANT' && item.holdStage === 'INTERESTED' && button('DECLINE', false, 'Rút yêu cầu')}
    </>}
    {item.status === 'DEPOSIT_CONFIRMED' && role === 'TENANT' && item.holdStage === 'SIGNING' && button('REQUEST_REVIEW')}
    {item.status === 'DEPOSIT_SUBMITTED' && role === 'ADMIN' && item.holdStage === 'VERIFYING' && button('NOT_RECEIVED')}
    {item.status === 'DEPOSIT_CONFIRMED' && role === 'ADMIN' && item.holdStage === 'REVIEW' && button('RESUME')}
    {action && <FormDialog title={actions[action][0]} context={`LH${item.id} · ${item.room.roomName}`}
      onSubmit={submit} busy={busy} error={error} submitLabel="Xác nhận" onClose={() => setAction(undefined)}>
      <p>{actions[action][1]}</p>
      {action === 'RESCHEDULE' && <label>Giờ xem mới<input className="input-control" type="datetime-local" name="time" required /></label>}
    </FormDialog>}
  </>;
}
