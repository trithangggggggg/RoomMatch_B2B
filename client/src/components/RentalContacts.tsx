import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { House, MessageSquare, Pencil } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import api from '../apis/axiosClient';
import { useAuth } from '../store/AuthContext';
import { useChat } from '../store/ChatContext';
import { contactsPath, useRentalContacts, type RentalContact } from '../hooks/useRentalContacts';
import { FormDialog } from './modals/FormDialog';
import './RentalContacts.css';

export function TenantNickname({ tenantId, name, nickname }: { tenantId: number; name: string; nickname?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { user, showToast } = useAuth();
  const cache = useQueryClient();
  const title = nickname ? 'Sửa tên gợi nhớ' : 'Đặt tên gợi nhớ';

  async function save(e: FormEvent<HTMLFormElement>) {
    const value = String(new FormData(e.currentTarget).get('nickname') ?? '').trim();
    setBusy(true);
    setError('');
    try {
      await api.put(`${contactsPath}/${tenantId}/nickname`, { nickname: value });
      cache.setQueryData<RentalContact[]>(['portal', 'contracts', user?.id, contactsPath], old =>
        old?.map(c => c.partnerId === tenantId ? { ...c, nickname: value } : c));
      setOpen(false);
      showToast(value ? 'Đã lưu tên gợi nhớ' : 'Đã bỏ tên gợi nhớ', 'success');
    } catch {
      setError('Không lưu được tên gợi nhớ. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <>
    <button type="button" className="rental-nickname" title={title} aria-label={`${title} cho ${name}`}
      onClick={e => { e.stopPropagation(); setError(''); setOpen(true); }}>
      <Pencil size={14}/>{nickname || 'Đặt tên gợi nhớ'}
    </button>
    {open && <FormDialog title={title} context={name} onClose={() => setOpen(false)}
      submitLabel="Lưu" onSubmit={save} error={error} busy={busy} size="small">
      <label>Tên gợi nhớ
        <input className="input-control" name="nickname" maxLength={60} defaultValue={nickname ?? ''}
          placeholder="Ví dụ: An phòng 302" autoComplete="off"/>
      </label>
      <small>Chỉ bạn thấy tên này. Để trống và lưu để dùng lại tên thật.</small>
    </FormDialog>}
  </>;
}

export function RentalContacts() {
  const { user, showToast } = useAuth();
  const { startConversationWith } = useChat();
  const { contacts, failed, retry } = useRentalContacts();
  const [opening, setOpening] = useState<number>();
  const owner = user?.role === 'LANDLORD';

  async function chat(c: RentalContact) {
    setOpening(c.contractId);
    try {
      const thread = await startConversationWith(c.partnerId, c.roomId);
      if (!thread) showToast('Chưa mở được cuộc trò chuyện. Vui lòng thử lại.', 'error');
    } finally { setOpening(undefined); }
  }

  if (failed && !contacts.length) return <button className="btn btn-outline" onClick={() => retry()}>Tải lại danh sách đang thuê</button>;
  if (!contacts.length) return null;
  return <section className="rental-contacts">
    <div className="rental-heading">
      <h3>{owner ? 'Khách đang thuê' : 'Phòng đang thuê'}</h3>
      <Link to={owner ? '/landlord/tenants' : '/tenant/contracts'}>{owner ? 'Quản lý khách thuê' : 'Hợp đồng'}</Link>
    </div>
    <div className="rental-list">
      {contacts.map(c => <div key={c.contractId} className="rental-contact">
        <span className="rental-icon"><House size={20}/></span>
        <div className="rental-summary">
          <strong>{owner ? c.partnerName : c.roomName}</strong>
          <span>{owner ? c.roomName : 'Chủ trọ · ' + c.partnerName}</span>
          {owner ? <TenantNickname tenantId={c.partnerId} name={c.partnerName} nickname={c.nickname}/> :
            <b>{c.monthlyRent.toLocaleString('vi-VN')} đ/tháng</b>}
        </div>
        <button className="btn btn-primary" disabled={opening !== undefined} onClick={() => chat(c)}>
          <MessageSquare size={16}/>{opening === c.contractId ? 'Đang mở…' : owner ? 'Nhắn tin' : 'Chat với chủ trọ'}
        </button>
      </div>)}
    </div>
  </section>;
}
