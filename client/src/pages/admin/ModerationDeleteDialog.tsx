import { useState } from 'react';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { FormDialog } from '../../components/modals/FormDialog';

interface Props {
  id: number;
  resource: 'reviews' | 'reports';
  onClose: () => void;
  onDeleted: () => void;
}

export function ModerationDeleteDialog({ id, resource, onClose, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const report = resource === 'reports';
  const item = report ? 'báo cáo' : 'đánh giá';
  async function submit() {
    setBusy(true);
    try {
      await api.delete('/admin/' + resource + '/' + id);
      onClose();
      onDeleted();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || 'Không thể xóa. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }
  return <FormDialog title={'Xóa ' + item + ' #' + id + '?'} size="small" danger busy={busy} error={error}
    submitLabel={'Xóa ' + item} onClose={onClose} onSubmit={submit}>
    <p>{report ? 'Người gửi sẽ không còn thấy báo cáo trong lịch sử.' :
      'Đánh giá và phản hồi sẽ bị gỡ khỏi tin đăng. Người thuê sẽ nhận thông báo.'} Bạn không thể hoàn tác.</p>
  </FormDialog>;
}
