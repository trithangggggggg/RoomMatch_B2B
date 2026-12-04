import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import api from '../../apis/axiosClient';

export const OAuth2RedirectHandler: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setUser, showToast } = useAuth();
  const [status] = useState('Đang xử lý đăng nhập...');

  useEffect(() => {
    const processOAuth2Redirect = async () => {
      const searchParams = new URLSearchParams(location.search);
      const token = searchParams.get('token');
      const error = searchParams.get('error');

      if (error) {
        showToast(`Đăng nhập thất bại: ${error}`, 'error');
        navigate('/login');
        return;
      }

      if (token) {
        try {
          localStorage.setItem('accessToken', token);
          
          // Fetch user profile
          const res = await api.get('/users/profile');
          const userData = res.data;
          
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
          showToast('Đăng nhập mạng xã hội thành công!', 'success');

          // Redirect based on role
          if (userData.role === 'ADMIN') {
            navigate('/admin/dashboard');
          } else if (userData.role === 'LANDLORD') {
            navigate('/landlord/dashboard');
          } else {
            navigate('/');
          }
        } catch (err) {
          showToast('Không thể tải thông tin tài khoản', 'error');
          localStorage.removeItem('accessToken');
          navigate('/login');
        }
      } else {
        showToast('Không tìm thấy token xác thực', 'error');
        navigate('/login');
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
