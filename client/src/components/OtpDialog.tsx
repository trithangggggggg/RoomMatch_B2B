import { useState } from 'react';
import { isAxiosError, type AxiosResponse } from 'axios';
import { OtpForm } from './OtpForm';
import { FormDialog } from './modals/FormDialog';

type Challenge = {
  newAddress?: boolean; destination?: string; message: string; expiresIn?: number; resendIn?: number;
};

interface Props {
  initial: Challenge;
  title: string;
  request: (code: string, newAddress: boolean) => Promise<AxiosResponse>;
  success: (response: AxiosResponse) => void;
  cancel: () => void;
}

export function OtpDialog({ initial, title, request, success, cancel }: Props) {
  const [challenge, setChallenge] = useState(initial);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);

  async function send(resend = false) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await request(resend ? '' : code, !resend && !!challenge.newAddress);
      if (!response.data.otpRequired) return success(response);
      const next: Challenge = response.data;
      const changed = !!next.newAddress !== !!challenge.newAddress;
      setChallenge(next);
      setCode('');
      setRound(n => n + 1);
      setError(!changed && !resend ? next.message : '');
    } catch (err) {
      const message = (isAxiosError(err) && err.response?.data?.message) || 'Không thể xác minh. Kiểm tra kết nối và thử lại.';
      setError(message);
      if (resend) throw new Error(message);
    } finally { setBusy(false); }
  }
  return <FormDialog size="small" title={challenge.newAddress ? 'Xác minh email mới' : title}
    submitLabel="Xác nhận" busy={busy} disabled={code.length !== 6} onClose={cancel} onSubmit={() => void send()}>
    {!error && <small>{challenge.message}</small>}
    <OtpForm key={round} busy={busy} email={challenge.destination} value={code} error={error}
      expiresIn={challenge.expiresIn} resendIn={challenge.resendIn} restart={challenge.newAddress}
      onChange={value => { setError(''); setCode(value); }} onResend={() => send(true)}/>
  </FormDialog>;
}
