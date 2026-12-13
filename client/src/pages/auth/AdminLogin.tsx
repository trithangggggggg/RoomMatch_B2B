import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { ShieldAlert, ArrowLeft, Eye, EyeOff } from 'lucide-react';

export const AdminLogin: React.FC = () => {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Vui lòng điền đầy đủ thông tin đăng nhập', 'warning');
      return;
    }

    setLoading(true);
    try {
      await login(email, password, ['ADMIN']);
      navigate('/admin/dashboard');
    } catch (err) {
      // Xử lý trong Context
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ background: 'radial-gradient(circle at bottom, rgba(239, 68, 68, 0.08) 0%, transparent 60%)' }}>
      <div className="auth-card" style={{ maxWidth: '400px', padding: '2rem 1.5rem', borderColor: 'var(--danger-glow)', boxShadow: '0 20px 25px -5px rgba(239, 68, 68, 0.05)' }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', textDecoration: 'none', transition: 'color 0.2s' }} className="hover-text-primary">
          <ArrowLeft size={14} /> Quay lại cổng người dùng
        </Link>
        <div className="auth-header" style={{ marginBottom: '1.5rem' }}>
          <div style={{
            display: 'inline-flex',
            padding: '0.6rem',
            backgroundColor: 'var(--danger-glow)',
            color: 'var(--danger)',
            borderRadius: '50%',
            marginBottom: '0.75rem'
          }}>
            <ShieldAlert size={24} />
          </div>
          <h2 style={{ color: 'var(--text-heading)', fontSize: '1.3rem' }}>Cổng Quản Trị Viên</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Đăng nhập quản trị hệ thống</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <input
              type="email"
              id="admin-email"
              className="input-control"
              placeholder="Email quản trị"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
              style={{ fontSize: '0.9rem', padding: '0.6rem 0.75rem' }}
            />
          </div>

          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
            <div className="input-with-icon">
              <input
                type={showPassword ? 'text' : 'password'}
                id="admin-password"
                className="input-control"
                placeholder="Mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
                style={{ fontSize: '0.9rem', padding: '0.6rem 0.75rem', paddingRight: '2.5rem' }}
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
          </div>

          <button type="submit" className="btn btn-danger" style={{ width: '100%', padding: '0.6rem', fontSize: '0.9rem' }} disabled={loading}>
            {loading ? 'Đang xác thực...' : 'Vào trang quản trị'}
          </button>
        </form>
      </div>
    </div>
  );
};
