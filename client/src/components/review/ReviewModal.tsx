import { useState } from 'react';
import { Star } from 'lucide-react';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { FormDialog } from '../modals/FormDialog';

interface Props {
  open: boolean;
  roomId: number;
  contractId?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ReviewModal(props: Props) {
  return props.open ? <ReviewEditor {...props}/> : null;
}

function ReviewEditor({ roomId, contractId, onClose, onSuccess }: Props) {
  const { showToast } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    try {
      await api.post('/reviews/room/' + roomId, { contractId, rating, comment: comment.trim() });
      showToast('Đã đăng đánh giá của bạn.', 'success');
      onClose();
      onSuccess?.();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || 'Không thể gửi đánh giá. Hãy thử lại.');
    } finally { setBusy(false); }
  }
  return <FormDialog title="Đánh giá phòng" context={contractId ? 'Hợp đồng #' + contractId : 'Phòng #' + roomId}
    submitLabel="Đăng đánh giá" busy={busy} onSubmit={submit} onClose={onClose} error={error}>
    <div className="rating-picker" role="group" aria-label="Chọn số sao">
      {[1, 2, 3, 4, 5].map(stars => <button key={stars} type="button" aria-pressed={rating === stars}
        aria-label={stars + ' sao'} disabled={busy} onClick={() => setRating(stars)}>
        <Star size={26} fill={stars <= rating ? 'currentColor' : 'none'}/>
      </button>)}
    </div>
    <label htmlFor="review-content">Nhận xét <small>{comment.length}/1000</small></label>
    <textarea id="review-content" rows={4} className="input-control" maxLength={1000}
      placeholder="Điều gì khiến bạn hài lòng hoặc cần cải thiện?" disabled={busy}
      value={comment} onChange={e => setComment(e.target.value)}/>
    <small>Đánh giá hiển thị công khai. Tránh đưa thông tin liên hệ hoặc nội dung riêng tư.</small>
  </FormDialog>;
}
