import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import Swal from 'sweetalert2';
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
  onClose: () => void;
  onSent: () => void;
}

export function ViewingFeedbackModal({ id, roomName, appeal, onClose, onSent }: Props) {
  const { showToast } = useAuth();
  const [choice, setChoice] = useState<ViewingFeedback>();
  const [busy, setBusy] = useState(false);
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
      const confirm = await Swal.fire({
        title: appeal ? 'Gửi kháng nghị?' : 'Gửi phản hồi?',
        text: appeal ? 'Admin sẽ đối chiếu giải trình và chứng cứ của bạn. Bạn chỉ được gửi một lần.'
          : feedbackLabels[choice!] + '. Bạn chỉ được phản hồi một lần.',
        icon: 'question', showCancelButton: true, confirmButtonText: 'Xác nhận gửi', cancelButtonText: 'Xem lại',
      });
      if (!confirm.isConfirmed) return;
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (appeal) await api.put(`/v1/landlord/leakage-alerts/${id}/appeal`, data, config);
      else await api.post(`/v1/rental-requests/${id}/post-viewing-feedback`, data, config);
      showToast(appeal ? 'Đã gửi kháng nghị để Admin xem xét.' : 'RoomMatch đã nhận phản hồi của bạn.', 'success');
      onSent();
    } catch (error) {
      showToast((isAxiosError(error) && error.response?.data?.message) || 'Gửi không thành công. Vui lòng thử lại.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="modal-overlay">
      <section className="auth-card contract-modal-shell viewing-feedback" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
        <div className="modal-header contract-modal-header">
          <h3 id="feedback-title">{title}</h3>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={onClose} disabled={busy}><X size={16} /></button>
        </div>
        <form className="contract-modal-body" onSubmit={submit}>
          <strong>{roomName}</strong>
          {!appeal && <fieldset disabled={busy}>
            <legend>Buổi xem phòng của bạn thế nào?</legend>
            {(Object.keys(feedbackLabels) as ViewingFeedback[]).map(key => (
              <label className="feedback-choice" key={key}>
                <input required type="radio" name="feedback" checked={choice === key} value={key} onChange={() => setChoice(key)} />
                {feedbackLabels[key]}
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
          {choice === 'MISMATCH_OR_UNAVAILABLE' && <small>Admin sẽ xem xét yêu cầu hoàn cọc 50.000 đ của bạn.</small>}
          <button type="submit" className="btn btn-primary" disabled={busy || (!appeal && !choice)}>
            {busy ? 'Đang xử lý…' : appeal ? 'Gửi kháng nghị' : 'Gửi phản hồi'}
          </button>
        </form>
      </section>
    </div>, document.body
  );
}
