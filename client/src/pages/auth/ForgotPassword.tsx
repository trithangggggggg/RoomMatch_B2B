import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LockKeyhole, Mail } from 'lucide-react';
import { isAxiosError } from 'axios';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { OtpForm } from '../../components/OtpForm';
import { AccountField, AuthLayout, SubmitButton } from './AuthLayout';
import { focusFirstError } from './authValidation';

export function ForgotPassword() {
  const { showToast } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const errors = {
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? '' : 'Nhập địa chỉ email hợp lệ.',
    password: password.length >= 8 && password.trim() ? '' : 'Mật khẩu cần ít nhất 8 ký tự.',
    confirm: password === confirm ? '' : 'Mật khẩu chưa khớp.',
  };

  async function send() {
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
      setSubmitted(false);
    } catch (err) {
      throw new Error((isAxiosError(err) && err.response?.data?.message) || 'Chưa gửi được yêu cầu. Hãy kiểm tra kết nối.');
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    if (sent && code.length !== 6) {
      event.currentTarget.querySelector<HTMLInputElement>('.otp-digits input')?.focus();
      return;
    }
    if (focusFirstError(event.currentTarget, sent ? errors : { email: errors.email })) return;
    try {
      if (!sent) return await send();
      setBusy(true);
      await api.post('/auth/verify-otp', { email: email.trim(), otpCode: code, newPassword: password });
      showToast('Đã đổi mật khẩu. Hãy đăng nhập lại.', 'success');
      navigate('/login');
    } catch (err) {
      setError(isAxiosError(err) ? err.response?.data?.message || 'Mất kết nối. Vui lòng thử lại.' :
        err instanceof Error ? err.message : 'Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <AuthLayout title={sent ? 'Đặt lại mật khẩu' : 'Quên mật khẩu'}
    subtitle={sent ? 'Nếu tài khoản hợp lệ, hãy kiểm tra email và thư rác.' : 'Nhập email đã đăng ký để nhận mã xác minh.'}
    footer={<Link to="/login">Quay lại đăng nhập</Link>}>
    <form noValidate onSubmit={submit}>
      {!sent ? <AccountField id="email" icon={Mail} label="Email" type="email" autoComplete="email"
        error={error || (submitted ? errors.email : '')} value={email} disabled={busy}
        onChange={e => { setEmail(e.target.value); setError(''); }}/> : <>
        <OtpForm email={email.trim()} value={code} onChange={value => { setCode(value); setError(''); }}
          onResend={send} busy={busy} error={error || (submitted && code.length !== 6 ? 'Nhập đủ 6 chữ số.' : '')}/>
        <AccountField id="password" label="Mật khẩu mới" type="password" icon={LockKeyhole} autoComplete="new-password"
          value={password} onChange={e => setPassword(e.target.value)} disabled={busy} error={submitted ? errors.password : ''}/>
        <AccountField id="confirm" label="Nhập lại mật khẩu" type="password" icon={LockKeyhole} autoComplete="new-password"
          value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} error={submitted ? errors.confirm : ''}/>
      </>}
      <SubmitButton loading={busy}>{sent ? 'Đổi mật khẩu' : 'Gửi mã xác minh'}</SubmitButton>
      {sent && <button type="button" className="account-edit" disabled={busy} onClick={() => {
        setSent(false); setError(''); setSubmitted(false); setCode(''); setPassword(''); setConfirm('');
      }}>Đổi địa chỉ email</button>}
    </form>
  </AuthLayout>;
}
