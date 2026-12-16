import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BACKEND_ORIGIN } from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';

export const Login: React.FC = () => {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (searchParams.get('expired') === 'true') {
      showToast('Phiên làm việc hết hạn. Vui lòng đăng nhập lại.', 'warning');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Vui lòng điền đầy đủ thông tin', 'warning');
      return;
    }

    setLoading(true);
    try {
      await login(email, password, ['TENANT', 'LANDLORD']);
      navigate('/');
    } catch (err) {
      // Xử lý trong AuthContext
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ background: 'radial-gradient(circle at bottom, var(--primary-glow) 0%, transparent 60%)' }}>
      <div className="auth-card" style={{ maxWidth: '750px', padding: '2.5rem', textAlign: 'left' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', textDecoration: 'none', transition: 'color 0.2s' }} className="hover-text-primary">
          <ArrowLeft size={14} /> Quay lại trang chủ
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '0.25rem' }}>Chào Mừng Trở Lại</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Đăng nhập vào tài khoản Trozi</p>
          </div>
          <img src="/trozi-logo-bg.jpg" alt="Trozi" className="trozi-brand-logo-bg" />
        </div>

        <div style={{ display: 'flex', gap: '2rem', alignItems: 'stretch' }}>
          {/* Cột trái: Form nhập liệu */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <form onSubmit={handleSubmit}>
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <div className="input-with-icon">
                  <Mail size={16} className="input-icon" style={{ left: '0.6rem' }} />
                  <input
                    type="text"
                    id="email"
                    className="input-control"
                    placeholder="Email hoặc Số điện thoại"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem', paddingLeft: '2.2rem' }}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                <div className="input-with-icon">
                  <Lock size={16} className="input-icon" style={{ left: '0.6rem' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    className="input-control"
                    placeholder="Mật khẩu"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem', paddingLeft: '2.2rem', paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    className="input-action"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.35rem' }}>
                  <Link to="/forgot-password" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Quên mật khẩu?</Link>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem' }} disabled={loading}>
                {loading ? 'Đang xử lý...' : 'Đăng nhập'}
              </button>
            </form>
          </div>

          {/* Đường kẻ dọc phân cách */}
          <div style={{ width: '1px', backgroundColor: 'var(--border-color)' }}></div>

          {/* Cột phải: OAuth & Links */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem', textAlign: 'center' }}>
              Hoặc đăng nhập bằng
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <a href={`${BACKEND_ORIGIN}/oauth2/authorization/google`} className="btn btn-outline" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', textDecoration: 'none', color: 'var(--text-primary)', padding: '0.5rem', fontSize: '0.85rem' }}>
                <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google" style={{ width: '16px', height: '16px' }} />
                Google
              </a>
              <a href={`${BACKEND_ORIGIN}/oauth2/authorization/facebook`} className="btn btn-outline" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', textDecoration: 'none', color: 'var(--text-primary)', backgroundColor: '#1877F2', borderColor: '#1877F2', padding: '0.5rem', fontSize: '0.85rem' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'white' }}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                <span style={{ color: 'white' }}>Facebook</span>
              </a>
            </div>

            <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', textAlign: 'center', fontSize: '0.8rem' }}>
              <Link to="/register">Chưa có tài khoản? <strong>Đăng ký</strong></Link>
              <Link to="/admin/login" style={{ color: 'var(--text-muted)' }}>Đăng nhập Quản trị viên</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
