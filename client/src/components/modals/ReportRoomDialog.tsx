import { useState } from 'react';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { FormDialog } from './FormDialog';

const reasons = ['Giá thuê không đúng', 'Thông tin hoặc ảnh sai', 'Phòng đã hết', 'Yêu cầu chuyển tiền bất thường', 'Khác'];

export function ReportRoomDialog({ room, onClose }: { room: { id: number; roomName: string }; onClose: () => void }) {
  const { showToast } = useAuth();
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const limit = 1000 - (reason ? reason.length + 2 : 0);

  async function submit() {
    if (!reason || !detail.trim() || detail.length > limit) {
      document.getElementById(!reason ? 'report-category' : 'report-reason')?.focus();
      setError(!reason ? 'Chọn lý do báo cáo.' : !detail.trim() ? 'Mô tả vấn đề bạn gặp phải.' : 'Hãy rút ngắn nội dung báo cáo.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/reports/room/' + room.id, { reason: reason + ': ' + detail.trim() });
      showToast((data.duplicate ? 'Bạn đã gửi báo cáo #' : 'Đã gửi báo cáo #') + data.id +
        '. Xem kết quả trong mục Báo cáo của tôi.', 'success');
      onClose();
    } catch (e) {
      setError((isAxiosError(e) && e.response?.data?.message) || 'Chưa gửi được báo cáo. Hãy thử lại.');
    } finally { setBusy(false); }
  }
  return <FormDialog title="Báo cáo vi phạm" context={'#' + room.id + ' · ' + room.roomName} busy={busy}
    submitLabel="Gửi báo cáo" onClose={onClose} onSubmit={submit} error={error}>
    <label htmlFor="report-category">Lý do báo cáo</label>
    <select id="report-category" className="input-control" value={reason} disabled={busy}
      onChange={e => { setReason(e.target.value); setError(''); }}>
      <option value="">Chọn vấn đề bạn gặp</option>
      {reasons.map(label => <option key={label}>{label}</option>)}
    </select>
    <label htmlFor="report-reason">Mô tả chi tiết <small>{detail.length}/{limit}</small></label>
    <textarea id="report-reason" className="input-control" value={detail} rows={3} maxLength={limit}
      disabled={busy} placeholder="Ví dụ, giá thực tế khác với giá trên tin đăng…"
      onChange={e => { setDetail(e.target.value); setError(''); }}/>
    <small>Trozi sẽ giữ kín danh tính của bạn với chủ trọ. Không đưa thông tin cá nhân vào mô tả.</small>
  </FormDialog>;
}
