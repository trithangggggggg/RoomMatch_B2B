import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import api from '../../apis/axiosClient';

export const OAuth2RedirectHandler: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setUser, showToast } = useAuth();
  const [status] = useState('Đang xử lý đăng nhập...');

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const processOAuth2Redirect = async () => {
      const searchParams = new URLSearchParams(location.search);
      const code = searchParams.get('code');
      window.history.replaceState(window.history.state, '', location.pathname);
      if (code) {
        try {
          const { data } = await api.post('/auth/oauth/exchange', { code });
          localStorage.setItem('accessToken', data.accessToken);
          localStorage.removeItem('refreshToken');
          // Fetch user profile
          const res = await api.get('/users/profile');
          const userData = res.data;
          
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
          showToast('Đăng nhập mạng xã hội thành công!', 'success');

          // Redirect based on role
          if (userData.role === 'ADMIN') {
            navigate('/admin/dashboard', { replace: true });
          } else if (userData.role === 'LANDLORD') {
            navigate('/landlord/dashboard', { replace: true });
          } else {
            navigate('/', { replace: true });
          }
        } catch (err) {
          showToast('Không thể tải thông tin tài khoản', 'error');
          localStorage.removeItem('accessToken');
          navigate('/login', { replace: true });
        }
      } else {
        showToast('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.', 'error');
        navigate('/login', { replace: true });
      }
    };

    processOAuth2Redirect();
  }, [location, navigate, setUser, showToast]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>{status}</h3>
        <p style={{ color: 'var(--text-muted)' }}>Vui lòng chờ trong giây lát...</p>
      </div>
    </div>
  );
};
