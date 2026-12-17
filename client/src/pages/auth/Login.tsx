import { useState, useEffect, useEffectEvent, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LockKeyhole, Mail, Shield } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { AccountField, AuthLayout, SocialLogin, SubmitButton } from './AuthLayout';
import { focusFirstError, loginIdError } from './authValidation';

export function Login() {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [submitted, setSubmitted] = useState(false);
  const errors = {
    email: loginIdError(email),
    password: password.trim() ? '' : 'Nhập mật khẩu.',
  };

  const notifyExpired = useEffectEvent(() => {
    showToast('Phiên làm việc hết hạn. Vui lòng đăng nhập lại.', 'warning');
  });

  useEffect(() => {
    if (searchParams.get('expired') === 'true') notifyExpired();
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (focusFirstError(event.currentTarget, errors)) return;
    setLoading(true);
    try {
      await login(email, password, ['TENANT', 'LANDLORD']);
      navigate('/');
    } catch {
      // AuthContext displays the login error.
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Chào mừng trở lại"
      subtitle="Đăng nhập vào tài khoản Trozi"
      footer={
        <>
          <span>Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link></span>
          <Link to="/admin/login" className="account-secondary">
            <Shield size={14} aria-hidden /> Đăng nhập Quản trị viên
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={handleSubmit}>
        <AccountField
          error={submitted ? errors.email : ''}
          id="email" label="Email hoặc số điện thoại" icon={Mail}
          placeholder="Nhập email hoặc số điện thoại" autoComplete="username" autoCapitalize="none"
          value={email} onChange={e => setEmail(e.target.value)} disabled={loading}
        />
        <AccountField
          error={submitted ? errors.password : ''}
          id="password" label="Mật khẩu" icon={LockKeyhole} type="password"
          action={<Link to="/forgot-password">Quên mật khẩu?</Link>}
          placeholder="Nhập mật khẩu" autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)} disabled={loading}
        />
        <SubmitButton loading={loading}>{loading ? 'Đang đăng nhập…' : 'Đăng nhập'}</SubmitButton>
      </form>
      <SocialLogin />
    </AuthLayout>
  );
}
