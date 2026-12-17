import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { Mail, CheckCircle, ArrowLeft } from 'lucide-react';
import api from '../../apis/axiosClient';

export const ForgotPassword: React.FC = () => {
  const { showToast } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      showToast('Vui lòng nhập địa chỉ email', 'warning');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setOtpSent(true);
      showToast('Nếu tài khoản hợp lệ, vui lòng kiểm tra email để lấy mã xác minh.', 'success');
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Không thể gửi mã xác nhận';
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || !newPassword || !confirmPassword) {
      showToast('Vui lòng điền đầy đủ thông tin', 'warning');
      return;
    }

    if (newPassword.length < 8) {
      showToast('Mật khẩu mới phải tối thiểu 8 ký tự', 'warning');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp', 'error');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/verify-otp', {
        email,
        otpCode,
        newPassword
      });
      showToast('Khôi phục mật khẩu thành công! Hãy đăng nhập lại.', 'success');
      navigate('/login');
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Khôi phục mật khẩu thất bại';
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Quay lại trang Đăng nhập
        </Link>
        <div className="auth-header">
          <h2>Quên mật khẩu?</h2>
          <p>Lấy lại quyền truy cập tài khoản của bạn qua mã xác thực OTP</p>
        </div>

        {!otpSent ? (
          <form onSubmit={handleSendOtp}>
            <div className="form-group">
              <label htmlFor="email">Nhập email đã đăng ký</label>
              <input
                type="email"
                id="email"
                className="input-control"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
              <Mail size={18} /> {loading ? 'Đang gửi...' : 'Gửi mã xác thực OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword}>
            <div style={{
              backgroundColor: 'var(--primary-light)',
              color: 'var(--primary)',
              padding: '0.75rem',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontWeight: 500,
              marginBottom: '1.25rem'
            }}>
              Kiểm tra hộp thư và thư rác của <strong>{email}</strong>. Mã có hiệu lực trong 5 phút.
            </div>

            <div className="form-group">
              <label htmlFor="otpCode">Mã OTP (6 chữ số)</label>
              <input
                type="text"
                id="otpCode"
                className="input-control"
                placeholder="123456"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="newPassword">Mật khẩu mới</label>
              <input
                type="password"
                id="newPassword"
                className="input-control"
                placeholder="Tối thiểu 8 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Xác nhận mật khẩu mới</label>
              <input
                type="password"
                id="confirmPassword"
                className="input-control"
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
              <button 
                type="button" 
                className="btn btn-outline" 
                style={{ flex: 1 }}
                onClick={() => setOtpSent(false)}
                disabled={loading}
              >
                Quay lại
              </button>
              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ flex: 2 }} 
                disabled={loading}
              >
                <CheckCircle size={18} /> {loading ? 'Đang cập nhật...' : 'Xác nhận đổi'}
              </button>
            </div>
          </form>
        )}

        <div className="auth-footer">
          Quay lại <Link to="/login">Đăng nhập</Link>
        </div>
      </div>
    </div>
  );
};

