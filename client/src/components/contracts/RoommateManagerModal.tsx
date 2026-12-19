import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Plus, Trash2, X } from 'lucide-react';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { maskedIdentityCard } from '../../utils/identityCard';
import { FormDialog } from '../modals/FormDialog';
import './roommates.css';

interface Lease {
  id: number;
  roomName: string;
  tenantName: string;
  tenantPhone?: string;
}

interface Roommate {
  id: number;
  fullName: string;
  phoneNumber: string;
  cmnd: string;
  dob: string;
}

type Props = { contract?: Lease; onClose: () => void };

export function RoommateManagerModal({ contract, onClose }: Props) {
  return contract ? <Occupants key={contract.id} contract={contract} onClose={onClose} /> : null;
}

function Occupants({ contract, onClose }: Required<Props>) {
  const { user, showToast } = useAuth();
  const url = `/v1/roommates/contract/${contract.id}`;
  const list = useQuery({
    queryKey: ['roommates', user?.id, contract.id],
    queryFn: async ({ signal }) => (await api.get<Roommate[]>(url, { signal })).data,
    gcTime: 0,
    retry: false,
  });
  const [action, setAction] = useState<'add' | Roommate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const context = contract.roomName || `Hợp đồng #${contract.id}`;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

  function back() {
    setError('');
    setAction(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    if (!action || busy) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const fields = { fullName: value('fullName'), phoneNumber: value('phoneNumber'), cmnd: value('cmnd'), dob: value('dob') };
    if (action === 'add') {
      if (!fields.fullName) return setError('Vui lòng nhập họ và tên.');
      if (!fields.dob || fields.dob > today) return setError('Chọn ngày sinh hợp lệ, không sau hôm nay.');
      if (!/^(?:0|\+84)\d{9}$/.test(fields.phoneNumber)) return setError('Nhập số điện thoại 10 chữ số bắt đầu bằng 0 hoặc dùng mã +84.');
      if (!/^\d{9}(?:\d{3})?$/.test(fields.cmnd)) return setError('CMND cần 9 chữ số hoặc CCCD cần 12 chữ số.');
    }
    setBusy(true);
    setError('');
    try {
      if (action === 'add') await api.post(url, fields);
      else await api.delete(`/v1/roommates/${action.id}`);
      showToast(action === 'add' ? 'Đã thêm người ở ghép' : 'Đã xóa người ở ghép', 'success');
      await list.refetch();
      back();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || 'Chưa lưu được thay đổi. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  if (action) return (
    <FormDialog key={action === 'add' ? 'add' : action.id} context={context} onClose={back} onSubmit={submit}
      title={action === 'add' ? 'Thêm nhân khẩu' : 'Xóa người ở ghép?'}
      submitLabel={action === 'add' ? 'Lưu thông tin' : 'Xóa'} danger={action !== 'add'} busy={busy} error={error}>
      {action === 'add' ? <div className="occupant-fields">
        <label>Họ và tên<input name="fullName" className="input-control" autoComplete="off" placeholder="Nguyễn Văn An" required /></label>
        <label>Ngày sinh<input name="dob" className="input-control" type="date" max={today} required /></label>
        <label>Số điện thoại<input name="phoneNumber" className="input-control" type="tel" autoComplete="off" placeholder="10 chữ số" required /></label>
        <label>CMND/CCCD<input name="cmnd" className="input-control" inputMode="numeric" autoComplete="off" placeholder="9 hoặc 12 chữ số" required /></label>
      </div> : <p>Xóa <strong>{action.fullName}</strong> khỏi danh sách người ở ghép của phòng này?</p>}
    </FormDialog>
  );

  return createPortal(
    <div className="modal-overlay trozi-dialog" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="modal-content occupants" role="dialog" aria-modal="true" aria-labelledby="occupants-title">
        <header className="modal-header">
          <div><small>{context}</small><h3 id="occupants-title">Nhân khẩu hiện tại{list.isSuccess && ` (${list.data.length + 1})`}</h3></div>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={onClose}><X size={18}/></button>
        </header>
        <div className="modal-body">
          <div className="occupant primary-tenant">
            <div><small>Người thuê chính</small><strong>{contract.tenantName || 'Người đứng tên hợp đồng'}</strong>
              {contract.tenantPhone && <span>{contract.tenantPhone}</span>}</div>
          </div>
          <h4>Người ở ghép{list.isSuccess && ` (${list.data.length})`}</h4>
          {list.isPending ? <span role="status">Đang tải danh sách…</span> : list.isError ?
            <button className="btn btn-outline" onClick={() => list.refetch()}>Thử tải lại danh sách</button> :
            list.data.length === 0 ? <small>Chưa có người ở ghép.</small> :
            list.data.map(person => (
              <div className="occupant" key={person.id}>
                <div><strong>{person.fullName}</strong><span>{person.phoneNumber}</span>
                  <details><summary>Thông tin cá nhân</summary>
                    <small>Ngày sinh {person.dob?.split('-').reverse().join('/') || '—'}</small>
                    <small>CMND/CCCD {user?.role === 'TENANT' ? person.cmnd : maskedIdentityCard(person.cmnd)}</small>
                  </details>
                </div>
                <button className="occupant-delete" aria-label={`Xóa ${person.fullName}`} onClick={() => setAction(person)}>
                  <Trash2 size={17}/>
                </button>
              </div>
            ))}
        </div>
        <footer className="modal-footer">
          <button className="btn btn-primary" disabled={!list.isSuccess} onClick={() => setAction('add')}>
            <Plus size={18}/>Thêm nhân khẩu
          </button>
        </footer>
      </section>
    </div>, document.body,
  );
}
