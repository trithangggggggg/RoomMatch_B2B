import { useEffect, useId, useState } from 'react';
import './OtpForm.css';

interface Props {
  inputId?: string;
  value: string;
  onChange: (value: string) => void;
  onResend: () => Promise<void>;
  email?: string;
  error?: string;
  busy: boolean;
  expiresIn?: number;
  resendIn?: number;
  restart?: boolean;
}

export function OtpForm({ inputId, value, onChange, onResend, email, error, busy, expiresIn = 300, resendIn = 60, restart }: Props) {
  const generatedId = useId();
  const id = inputId || generatedId;
  const [start, setStart] = useState(Date.now);
  const [elapsed, setElapsed] = useState(0);
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);
  const remaining = Math.max(0, expiresIn - elapsed);
  const wait = Math.max(0, resendIn - elapsed);
  const destination = email?.replace(/^(.).*@/, '$1***@');
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [start]);

  async function resend() {
    setFailure('');
    setSending(true);
    try {
      await onResend();
      onChange('');
      setStart(Date.now());
      setElapsed(0);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Chưa gửi được mã. Hãy thử lại.');
    } finally { setSending(false); }
  }
  const message = failure || error || (!remaining && 'Mã hết hiệu lực. Hãy yêu cầu mã mới.');
  return <div className="otp-form">
    <label htmlFor={id}>Mã xác minh {destination && <>gửi tới <strong>{destination}</strong></>}</label>
    <div className="otp-digits">
      <input id={id} inputMode="numeric" autoComplete="one-time-code" autoFocus onFocus={e => e.target.select()} aria-label="Mã OTP gồm 6 chữ số"
        aria-invalid={!!message} aria-describedby={id + '-hint'} disabled={busy || sending}
        value={value} onChange={event => {
          setFailure('');
          onChange(event.target.value.replace(/\D/g, '').slice(0, 6));
        }}/>
      {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden data-active={i === Math.min(5, value.length)}>{value[i]}</span>)}
    </div>
    <div id={id + '-hint'}>
      {message && <p className="field-error" role="alert">{message}</p>}
      <div className="otp-tools">
        <span>Còn {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>
        <button type="button" disabled={busy || sending || wait > 0} onClick={resend}>
          {sending ? 'Đang gửi…' : restart ? 'Xác minh lại từ đầu' : 'Gửi lại mã'}{wait > 0 && ' (' + wait + 's)'}
        </button>
      </div>
    </div>
  </div>;
}
