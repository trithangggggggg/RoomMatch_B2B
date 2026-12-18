import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';
import { OtpForm } from '../../components/OtpForm';
import { useAuth } from '../../store/AuthContext';
import { AccountField, AuthLayout, SocialLogin, SubmitButton } from './AuthLayout';
import { focusFirstError, phoneError, registrationEmailError } from './authValidation';

export function RegistrationForm({ role }: { role: 'TENANT' | 'LANDLORD' }) {
  const { registerUser, verifyRegisterOtp } = useAuth();
  const navigate = useNavigate();
  const tenant = role === 'TENANT';
  const prefix = tenant ? 'tenant-' : 'landlord-';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const [submitted, setSubmitted] = useState(false);
  const errors = {
    fullName: !fullName.trim() ? 'Nhập họ và tên.' : fullName.trim().length > 100 ? 'Họ và tên tối đa 100 ký tự.' : '',
    email: registrationEmailError(email),
    phone: phoneError(phoneNumber),
    password: !password.trim() ? 'Nhập mật khẩu.' : password.length < 8 ? 'Cần ít nhất 8 ký tự.' : '',
    confirm: !confirmPassword ? 'Nhập lại mật khẩu.' : password !== confirmPassword ? 'Mật khẩu chưa khớp.' : '',
  };
  const [resending, setResending] = useState(false);
  const [failure, setFailure] = useState('');
  const register = () => registerUser({ fullName: fullName.trim(), email: email.trim(), phoneNumber: phoneNumber.trim(), password, role });
  const otpError = /^\d{6}$/.test(otpCode) ? '' : 'Nhập đủ 6 chữ số của mã OTP.';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (focusFirstError(event.currentTarget, errors, prefix)) return;
    setLoading(true);
    try {
      await register();
      setSubmitted(false);
      setIsOtpSent(true);
    } catch {
      // AuthContext displays the registration error.
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (otpError || loading || resending) return;
    setLoading(true);
    try {
      await verifyRegisterOtp(email.trim(), otpCode);
      navigate('/login');
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Chưa xác minh được mã.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      backToRoles
      title={isOtpSent ? 'Xác thực email' : tenant ? 'Đăng ký người thuê' : 'Đăng ký chủ trọ'}
      subtitle={isOtpSent ? 'Nhập mã OTP để hoàn tất đăng ký' : tenant ? 'Tạo tài khoản để tìm phòng trọ' : 'Đăng tin và quản lý phòng trọ'}
      footer={
        <>
          <span>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></span>
          <Link className="account-secondary" to={tenant ? '/register/landlord' : '/register/tenant'}>
            {tenant ? 'Đăng ký chủ trọ' : 'Đăng ký người thuê'}
          </Link>
        </>
      }
    >
      {isOtpSent ? (
        <form noValidate key="otp" onSubmit={handleOtpSubmit}>
          <OtpForm inputId={prefix + 'otp'} value={otpCode} email={email.trim()} busy={loading} onResend={async () => {
              setResending(true);
              try { await register(); setSubmitted(false); } finally { setResending(false); }
            }}
            onChange={value => { setOtpCode(value); setFailure(''); }}
            error={failure || (submitted ? otpError : '')}/>
          <SubmitButton loading={loading || resending}>{loading ? 'Đang xác thực…' : 'Xác thực tài khoản'}</SubmitButton>
          <button className="account-edit" type="button" disabled={loading}
            onClick={() => { setSubmitted(false); setIsOtpSent(false); setFailure(''); setOtpCode(''); }}>
            Quay lại sửa thông tin
          </button>
        </form>
      ) : (
        <form noValidate key="registration" onSubmit={handleSubmit}>
          <AccountField
            error={submitted ? errors.fullName : ''}
            id={prefix + 'fullName'} label="Họ và tên" icon={UserRound} placeholder="Nhập họ và tên" autoComplete="name"
            value={fullName} onChange={e => setFullName(e.target.value)} disabled={loading}
          />
          <div className="account-pair">
            <AccountField
              error={submitted ? errors.email : ''}
              id={prefix + 'email'} label="Email" icon={Mail} type="email" placeholder="Nhập email" autoComplete="email"
              value={email} onChange={e => setEmail(e.target.value)} disabled={loading}
            />
            <AccountField
              error={submitted ? errors.phone : ''}
              id={prefix + 'phone'} label="Số điện thoại" icon={Phone} type="tel" placeholder="Nhập số điện thoại" autoComplete="tel"
              value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} disabled={loading}
            />
          </div>
          <div className="account-pair">
            <AccountField
              error={submitted ? errors.password : ''}
              id={prefix + 'password'} label="Mật khẩu" icon={LockKeyhole} type="password"
              placeholder="Từ 8 ký tự" autoComplete="new-password"
              value={password} onChange={e => setPassword(e.target.value)} disabled={loading}
            />
            <AccountField
              error={submitted ? errors.confirm : ''}
              id={prefix + 'confirm'} label="Xác nhận mật khẩu" icon={LockKeyhole} type="password"
              placeholder="Nhập lại" autoComplete="new-password"
              value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} disabled={loading}
            />
          </div>
          <SubmitButton loading={loading}>{loading ? 'Đang gửi…' : 'Đăng ký'}</SubmitButton>
        </form>
      )}
      <SocialLogin />
    </AuthLayout>
  );
}
