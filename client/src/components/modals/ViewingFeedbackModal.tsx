import { useState, type FormEvent } from 'react';
import { FormDialog } from './FormDialog';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import './ViewingFeedbackModal.css';

export const feedbackLabels = {
  MATCHED_WAITING_CONTRACT: 'Phòng đúng mô tả — Đang trao đổi hoặc chờ hợp đồng',
  MISMATCH_OR_UNAVAILABLE: 'Phòng không đúng mô tả hoặc đã hết phòng — Đề nghị hoàn cọc',
  LANDLORD_FORCED_OFF_PLATFORM: 'Chủ trọ yêu cầu hoặc ép giao dịch ngoài sàn',
};
export type ViewingFeedback = keyof typeof feedbackLabels;

interface Props {
  id: number;
  roomName: string;
  appeal?: boolean;
  free?: boolean;
  onClose: () => void;
  onSent: () => void;
}

export function ViewingFeedbackModal({ id, roomName, free, appeal, onClose, onSent }: Props) {
  const { showToast } = useAuth();
  const [choice, setChoice] = useState<ViewingFeedback>();
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const title = appeal ? 'Gửi kháng nghị' : 'Phản hồi sau xem phòng';
  const withEvidence = appeal || choice === 'LANDLORD_FORCED_OFF_PLATFORM';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (!choice && !appeal)) return;
    const data = new FormData(event.currentTarget);
    const files = data.getAll('images').filter((file): file is File => file instanceof File && !!file.name);
    if (!files.length) data.delete('images');
    if (files.length > 3 || files.some(file => file.size > 10 * 1024 * 1024 || !file.size)) {
      showToast('Chọn tối đa 3 ảnh, mỗi ảnh không quá 10 MB và không được trống.', 'warning');
      return;
    }
    if (appeal && !String(data.get('landlordAppealNote') ?? '').trim()) {
      showToast('Vui lòng nhập nội dung giải trình.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (appeal) await api.put(`/v1/landlord/leakage-alerts/${id}/appeal`, data, config);
      else await api.post(`/v1/rental-requests/${id}/post-viewing-feedback`, data, config);
      showToast(appeal ? 'Đã gửi kháng nghị để Admin xem xét.' : 'Trozi đã nhận phản hồi của bạn.', 'success');
      onSent();
    } catch (error) {
      showToast((isAxiosError(error) && error.response?.data?.message) || 'Gửi không thành công. Vui lòng thử lại.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog size="wide" title={title} context={roomName} onClose={onClose} onSubmit={submit} busy={busy}
      submitLabel={appeal ? 'Gửi kháng nghị' : 'Gửi phản hồi'} disabled={!confirmed || (!appeal && !choice)}>
      <div className="viewing-feedback">
          {!appeal && <fieldset disabled={busy}>
            <legend>Buổi xem phòng của bạn thế nào?</legend>
            {(Object.keys(feedbackLabels) as ViewingFeedback[]).filter(key => !free || key !== 'MATCHED_WAITING_CONTRACT').map(key => (
              <label className="feedback-choice" key={key}>
                <input required type="radio" name="feedback" checked={choice === key} value={key} onChange={() => { setChoice(key); setConfirmed(false); }} />
                {free && key === 'MISMATCH_OR_UNAVAILABLE' ? 'Phòng sai mô tả hoặc đã hết' : feedbackLabels[key]}
              </label>
            ))}
          </fieldset>}
          {withEvidence && <>
            <label>{appeal ? 'Giải trình của bạn' : 'Mô tả sự việc (không bắt buộc)'}
              <textarea className="input-control" name={appeal ? 'landlordAppealNote' : 'evidenceNote'}
                maxLength={3000} rows={4} required={appeal} disabled={busy} />
            </label>
            <label>Ảnh chứng cứ (tối đa 3 ảnh, 10 MB mỗi ảnh)
              <input className="input-control" type="file" accept="image/*" name="images" multiple disabled={busy} />
              <small>Chỉ Admin được cấp liên kết xem ảnh. Bạn có thể che thông tin riêng tư không liên quan trước khi gửi.</small>
            </label>
          </>}
          {!free && choice === 'MISMATCH_OR_UNAVAILABLE' && <small>Admin sẽ xem xét yêu cầu hoàn cọc. Khoản cọc chưa được hoàn.</small>}
          {choice === 'MATCHED_WAITING_CONTRACT' && <small>Bạn có thể tiếp tục trao đổi hợp đồng với chủ trọ.</small>}
      <label className="report-lock"><input type="checkbox" checked={confirmed} disabled={busy}
        onChange={e => setConfirmed(e.target.checked)} /> Tôi đã kiểm tra nội dung và hiểu rằng chỉ được gửi một lần.</label>
      </div>
    </FormDialog>
  );
}
