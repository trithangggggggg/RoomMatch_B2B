import { useState } from 'react';
import { isAxiosError } from 'axios';
import { FormDialog } from './FormDialog';

interface Props {
  title: string;
  context: string;
  explanation: string;
  close: () => void;
  send: (reason: string) => Promise<void>;
}

export function DisputeDialog({ title, context, explanation, close, send }: Props) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    setBusy(true);
    try {
      await send(reason.trim());
      close();
    } catch (err) {
      setError((isAxiosError(err) && err.response?.data?.message) || 'Không thể gửi khiếu nại. Hãy thử lại.');
    } finally { setBusy(false); }
  }
  return <FormDialog title={title} context={context} busy={busy} error={error} disabled={!reason.trim()}
    submitLabel="Gửi khiếu nại" onSubmit={submit} onClose={close}>
    <p>{explanation}</p>
    <label htmlFor="dispute-reason">Lý do khiếu nại <small>{reason.length}/1000</small></label>
    <textarea className="input-control" id="dispute-reason" rows={4} maxLength={1000} required disabled={busy}
      value={reason} onChange={e => { setReason(e.target.value); setError(''); }} placeholder="Mô tả cụ thể vấn đề cần giải quyết…"/>
  </FormDialog>;
}
