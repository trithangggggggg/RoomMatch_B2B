import { useState, type ComponentProps, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, LoaderCircle, type LucideIcon } from 'lucide-react';
import { BACKEND_ORIGIN } from '../../apis/axiosClient';
import './AuthLayout.css';

type LayoutProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  backToRoles?: boolean;
};

export function AuthLayout({ title, subtitle, children, footer, backToRoles }: LayoutProps) {
  const { pathname } = useLocation();
  const landlord = pathname.startsWith('/register/landlord');
  const logo = (
    <Link className="account-brand" to="/" aria-label="Trozi – Trang chủ">
      <img src="/trozi-logo.png" alt="Trozi" />
    </Link>
  );

  return (
    <main className={pathname === '/login' ? 'account-page account-login' : 'account-page'}>
      <div className="account-card">
        <aside className="account-story">
          {logo}
          <p className="account-slogan">Tìm trọ khó,<br /><span>có Trozi.</span></p>
          <p className="account-copy">
            {pathname === '/login'
              ? 'Quay lại xem những căn phòng đã lưu và lịch hẹn xem phòng của bạn.'
              : landlord
              ? 'Đưa căn phòng còn trống của bạn đến gần hơn với người đang tìm thuê.'
              : 'Một ban công đón nắng, một góc học yên tĩnh. Bạn muốn căn phòng của mình thế nào?'}
          </p>
        </aside>
        <section className="account-panel" aria-labelledby="account-title">
          <header className="account-header">
            <div className="account-nav">
              <Link to={backToRoles ? '/register' : '/'}>
                <ArrowLeft size={16} aria-hidden />
                {backToRoles ? 'Chọn loại tài khoản' : 'Trang chủ'}
              </Link>
            </div>
            <div className="account-intro">
              <div>
                <h1 id="account-title">{title}</h1>
                <p>{subtitle}</p>
              </div>
              {logo}
            </div>
          </header>
          <div className="account-body">{children}</div>
          <div className="account-links">{footer}</div>
        </section>
      </div>
    </main>
  );
}

type FieldProps = ComponentProps<'input'> & {
  id: string;
  label: string;
  icon: LucideIcon;
  action?: ReactNode;
  error: string;
};

export function AccountField({ id, label, icon: Icon, action, error, type = 'text', ...input }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';

  return (
    <div className="account-field" data-invalid={!!error}>
      <div className="account-label">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className="account-input">
        <Icon size={15} aria-hidden />
        <input id={id} name={id} type={secret && visible ? 'text' : type} required
          aria-invalid={!!error} aria-describedby={error ? id + '-error' : undefined} {...input} />
        {secret && (
          <button
            type="button"
            aria-label={(visible ? 'Ẩn ' : 'Hiện ') + label.toLowerCase()}
            aria-controls={id}
            disabled={input.disabled}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
      {error && (
        <span className="account-error" id={id + '-error'} role="alert">
          <CircleAlert size={13} aria-hidden />{error}
        </span>
      )}
    </div>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button className="account-submit" type="submit" disabled={loading} aria-busy={loading}>
      {children}
      {loading ? <LoaderCircle size={15} aria-hidden /> : <ArrowRight size={15} aria-hidden />}
    </button>
  );
}

export function SocialLogin() {
  return (
    <>
      <div className="account-divider">Hoặc đăng nhập bằng</div>
      <div className="account-providers">
        <a href={BACKEND_ORIGIN + '/oauth2/authorization/google'}>
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" />
            <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06a6.6 6.6 0 0 1-6.16-4.56H2.16v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#fbbc05" d="M5.84 14.08a6.6 6.6 0 0 1 0-4.16V7.08H2.16a11 11 0 0 0 0 9.84Z" />
            <path fill="#ea4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.84 6.08l3.68 2.84A6.6 6.6 0 0 1 12 5.36Z" />
          </svg>
          Google
        </a>
        <a className="account-facebook" href={BACKEND_ORIGIN + '/oauth2/authorization/facebook'}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M23 12a11 11 0 1 0-12.72 10.87v-7.69H7.49V12h2.79V9.58c0-2.76 1.64-4.28 4.15-4.28 1.2 0 2.46.21 2.46.21v2.7H15.5c-1.36 0-1.78.84-1.78 1.71V12h3.04l-.49 3.18h-2.55v7.69A11 11 0 0 0 23 12Z" />
          </svg>
          Facebook
        </a>
      </div>
    </>
  );
}
