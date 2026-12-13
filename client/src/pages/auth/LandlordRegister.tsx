import { BACKEND_ORIGIN } from '../../apis/axiosClient';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { ArrowLeft } from 'lucide-react';

export const LandlordRegister: React.FC = () => {
  const { registerUser, verifyRegisterOtp, showToast } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // OTP states
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName || !email || !phoneNumber || !password || !confirmPassword) {
      showToast('Vui lòng nhập đầy đủ các trường thông tin', 'warning');
      return;
    }

    const emailClean = email.toLowerCase().trim();
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,6}$/;
    if (!emailRegex.test(emailClean)) {
      showToast('Email không đúng định dạng', 'warning');
      return;
    }

    const blockedDomains = ['gamil.com', 'gmal.com', 'gamil.co', 'yaho.com', 'yaho.co', 'hotamil.com', 'outlok.com'];
    if (blockedDomains.some(domain => emailClean.endsWith('@' + domain))) {
      showToast('Email chứa lỗi chính tả. Vui lòng kiểm tra lại.', 'warning');
      return;
    }

    const domain = emailClean.substring(emailClean.indexOf('@') + 1);
    const validSuffixes = ['.com', '.vn', '.edu', '.net', '.org'];
    if (!validSuffixes.some(suffix => domain.endsWith(suffix))) {
      showToast('Email phải sử dụng các đuôi tên miền hợp lệ', 'warning');
      return;
    }

    if (password.length < 8) {
      showToast('Mật khẩu tối thiểu phải 8 ký tự', 'warning');
      return;
    }

    if (password !== confirmPassword) {
      showToast('Mật khẩu xác nhận không trùng khớp', 'error');
      return;
    }

    setLoading(true);
    try {
      await registerUser({
        fullName,
        email,
        phoneNumber,
        password,
        role: 'LANDLORD' // Mặc định là Landlord
      });
      setIsOtpSent(true);
    } catch (err) {
      // Xử lý trong Context
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.length !== 6) {
      showToast('Vui lòng nhập đúng 6 số OTP', 'warning');
      return;
    }

    setLoading(true);
    try {
      await verifyRegisterOtp(email, otpCode);
      navigate('/login');
    } catch (err) {
      // Handled in Context
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ background: 'radial-gradient(circle at bottom, var(--primary-glow) 0%, transparent 60%)' }}>
      <div className="auth-card" style={{ maxWidth: '800px', padding: '2.5rem', textAlign: 'left' }}>
        <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem', textDecoration: 'none', transition: 'color 0.2s' }} className="hover-text-primary">
          <ArrowLeft size={14} /> Quay lại chọn tài khoản
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '0.25rem' }}>Đăng Ký Chủ Trọ</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tạo tài khoản để đăng tin và quản lý phòng trọ</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '2rem', alignItems: 'stretch' }}>
          {/* Cột trái: Form nhập liệu */}
          <div style={{ flex: 1 }}>
            {!isOtpSent ? (
              <form onSubmit={handleSubmit}>
                <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                  <input
                    type="text"
                    id="landlord-fullName"
                    className="input-control"
                    placeholder="Họ và tên"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                  <input
                    type="email"
                    id="landlord-email"
                    className="input-control"
                    placeholder="Địa chỉ Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                  <input
                    type="text"
                    id="landlord-phone"
                    className="input-control"
                    placeholder="Số điện thoại"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                  <input
                    type="password"
                    id="landlord-password"
                    className="input-control"
                    placeholder="Mật khẩu (Từ 8 ký tự)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <input
                    type="password"
                    id="landlord-confirm"
                    className="input-control"
                    placeholder="Xác nhận mật khẩu"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem' }}
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem' }} disabled={loading}>
                  {loading ? 'Đang gửi...' : 'Đăng ký'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleOtpSubmit}>
                <div style={{ marginBottom: '1.5rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Mã OTP 6 số đã được gửi tới email <strong>{email}</strong>. Vui lòng kiểm tra hộp thư đến hoặc mục thư rác.
                </div>
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <input
                    type="text"
                    id="landlord-otp"
                    className="input-control"
                    placeholder="Nhập mã OTP (6 số)"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    disabled={loading}
                    maxLength={6}
                    required
                    style={{ fontSize: '0.85rem', padding: '0.5rem 0.65rem', textAlign: 'center', letterSpacing: '0.2em', fontWeight: 'bold' }}
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem' }} disabled={loading}>
                  {loading ? 'Đang xác thực...' : 'Xác thực tài khoản'}
                </button>
                <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                  <button type="button" onClick={() => setIsOtpSent(false)} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.85rem' }}>
                    Quay lại sửa thông tin
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Đường kẻ dọc phân cách */}
          <div style={{ width: '1px', backgroundColor: 'var(--border-color)' }}></div>

          {/* Cột phải: OAuth & Links */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem', textAlign: 'center' }}>
              Hoặc đăng nhập nhanh bằng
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

            <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', textAlign: 'center', fontSize: '0.8rem' }}>
              <Link to="/login">Đã có tài khoản? <strong>Đăng nhập</strong></Link>
              <Link to="/register/tenant" style={{ color: 'var(--text-muted)' }}>Bạn là Người thuê? Đăng ký</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
