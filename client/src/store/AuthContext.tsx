import { verifiedRequest, VerificationCancelled } from '../components/actionOtp';
import { queryClient } from '../apis/queryClient';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../apis/axiosClient';
import type { User } from '../types';
import { X } from 'lucide-react';
import Favico from 'favico.js';

export interface Notification {
  id: number;
  title: string;
  content: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

interface Toast {
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, allowedRoles?: string[]) => Promise<void>;
  logout: () => void;
  performLogout: () => void;
  registerUser: (formData: any) => Promise<void>;
  verifyRegisterOtp: (email: string, otpCode: string) => Promise<void>;
  updateProfile: (
    fullName: string, 
    phoneNumber: string, 
    avatar: string | null,
    dob?: string,
    hktt?: string,
    idCardNumber?: string,
    idCardDate?: string,
    idCardPlace?: string,
    bankName?: string,
    bankAccountNumber?: string,
    bankAccountName?: string
  ) => Promise<void>;
  upgradeRole: () => Promise<void>;
  downgradeRole: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  toast: Toast | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  notifications: Notification[];
  unreadCount: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  const [favico] = useState(() => new Favico({ animation: 'popFade' }));

  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [retry, setRetry] = useState(0);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    const handleRealtimeNotification = (event: Event) => {
      const customEvent = event as CustomEvent<Notification>;
      const incoming = customEvent.detail;
      if (!incoming || !incoming.id) return;
      setNotifications((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        const next = [incoming, ...prev];
        const unread = next.filter((n) => !n.isRead).length;
        setUnreadCount(unread);
        favico.badge(unread);
        return next;
      });
      if (incoming.title) {
        showToast(incoming.title, 'info');
      }
    };
    window.addEventListener('roommatch:notification', handleRealtimeNotification);
    return () => window.removeEventListener('roommatch:notification', handleRealtimeNotification);
  }, [showToast, favico]);

  const fetchNotifications = useCallback(async () => {
    const session = localStorage.getItem('user');
    try {
      const res = await api.get('/notifications');
      if (!session || localStorage.getItem('user') !== session) return;
      setNotifications(res.data);
      const unread = res.data.filter((n: Notification) => !n.isRead).length;
      setUnreadCount(unread);
      favico.badge(unread);
    } catch (err) {
      console.error('Lỗi khi tải thông báo', err);
    }
  }, [favico]);

  useEffect(() => {
    if (!localStorage.getItem('accessToken')) {
      setLoading(false);
      return;
    }
    // Do not render cached account details until the server verifies the current session.
    const controller = new AbortController();
    const { signal } = controller;
    api.get('/users/profile', { signal, timeout: 15000 })
      .then(({ data }) => {
        if (signal.aborted || !localStorage.getItem('accessToken')) return;
        if (!data?.id || !data.role) throw new Error('Invalid profile');
        localStorage.setItem('user', JSON.stringify(data));
        setUser(data);
        setLoading(false);
        void fetchNotifications();
      })
      .catch(() => {
        if (!signal.aborted && localStorage.getItem('accessToken')) setSessionUnavailable(true);
      });
    return () => controller.abort();
  }, [retry, fetchNotifications]);

  const markAsRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => {
        const newCount = Math.max(0, prev - 1);
        favico.badge(newCount);
        return newCount;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
      favico.badge(0);
    } catch (err) {
      console.error(err);
    }
  };

  const login = async (email: string, password: string, allowedRoles?: string[]) => {
    try {
      const res = await verifiedRequest('post', '/auth/login', { email: email.trim(), password }, 'Xác minh đăng nhập');
      const { token, refreshToken: _refreshToken, ...userData } = res.data;
      
      if (allowedRoles && !allowedRoles.includes(userData.role)) {
         await api.post('/auth/logout', {});
         throw new Error('Tài khoản của bạn không có quyền truy cập cổng này.');
      }

      queryClient.clear();
      localStorage.setItem('accessToken', token);
      localStorage.removeItem('refreshToken');
      localStorage.setItem('user', JSON.stringify(userData));
      
      setUser(userData);
      fetchNotifications();
      showToast('Đăng nhập thành công', 'success');
    } catch (err: any) {
      if (err instanceof VerificationCancelled) throw err;
      const errMsg = err.response?.data?.message || err.message || 'Đăng nhập thất bại';
      showToast(errMsg, 'error');
      throw new Error(errMsg);
    }
  };

  const registerUser = async (formData: any) => {
    try {
      const res = await api.post('/auth/register', formData);
      showToast(res.data?.message || 'Đăng ký thành công! Vui lòng kiểm tra email để lấy mã OTP.', 'success');
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Đăng ký thất bại';
      showToast(errMsg, 'error');
      throw new Error(errMsg);
    }
  };

  const verifyRegisterOtp = async (email: string, otpCode: string) => {
    try {
      const res = await api.post('/auth/register/verify-otp', { email, otpCode });
      showToast(res.data?.message || 'Xác thực OTP thành công!', 'success');
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Xác thực OTP thất bại';
      showToast(errMsg, 'error');
      throw new Error(errMsg);
    }
  };

  const performLogout = () => {
    queryClient.clear();
    const refreshToken = localStorage.getItem('refreshToken');
    api.post('/auth/logout', { refreshToken }).catch(() => {});
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    favico.badge(0);
  };

  const confirmLogout = () => {
    performLogout();
    setIsLogoutModalOpen(false);
    showToast('Đã đăng xuất', 'success');
  };

  const logout = () => {
    setIsLogoutModalOpen(true);
  };

  const updateProfile = async (
    fullName: string, 
    phoneNumber: string, 
    avatar: string | null,
    dob?: string,
    hktt?: string,
    idCardNumber?: string,
    idCardDate?: string,
    idCardPlace?: string,
    bankName?: string,
    bankAccountNumber?: string,
    bankAccountName?: string
  ) => {
    try {
      const res = await api.put('/users/profile', { 
        fullName, phoneNumber, avatar, dob, hktt, idCardNumber, idCardDate, idCardPlace,
        bankName, bankAccountNumber, bankAccountName
      });
      const updatedUser = res.data;
      
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      showToast('Cập nhật thông tin thành công', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Cập nhật thất bại', 'error');
      throw err;
    }
  };

  const upgradeRole = async () => {
    try {
      const res = await api.put('/users/upgrade-role');
      const updatedUser = res.data;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      showToast('Nâng cấp tài khoản thành công! Bây giờ bạn có thể đăng phòng.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Nâng cấp thất bại', 'error');
      throw err;
    }
  };

  const downgradeRole = async () => {
    try {
      const res = await api.put('/users/downgrade-role');
      const updatedUser = res.data;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      showToast('Đã hủy cấp quyền Chủ trọ và quay về Người thuê.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Hủy thất bại', 'error');
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, loading, login, logout, performLogout, registerUser, verifyRegisterOtp, updateProfile, upgradeRole, downgradeRole, showToast, toast, setUser,
      notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead
    }}>
      {sessionUnavailable ? (
        <main role="alert" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
          <h2>Chưa thể tải thông tin tài khoản</h2>
          <p>Kiểm tra kết nối rồi thử lại. Phiên đăng nhập của bạn vẫn được giữ trên thiết bị này.</p>
          <button className="btn btn-primary" onClick={() => {
            setSessionUnavailable(false);
            setRetry(value => value + 1);
          }}>Thử lại</button>
          <button className="btn btn-outline" onClick={() => {
            performLogout();
            setSessionUnavailable(false);
            setLoading(false);
          }}>Đăng xuất</button>
        </main>
      ) : children}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <span>{toast.message}</span>
          </div>
        </div>
      )}
      {isLogoutModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 11000 }} onClick={() => setIsLogoutModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontWeight: 700 }}>Xác nhận đăng xuất</h3>
              <button type="button" onClick={() => setIsLogoutModalOpen(false)} className="close-btn" aria-label="Đóng"><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <p style={{ margin: 0, color: 'var(--text-main)', fontSize: '0.95rem' }}>
                Bạn có chắc chắn muốn đăng xuất khỏi tài khoản không?
              </p>
            </div>
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button 
                onClick={() => setIsLogoutModalOpen(false)} 
                className="btn btn-outline"
                style={{ padding: '0.5rem 1rem', borderRadius: '8px' }}
              >
                Hủy
              </button>
              <button 
                onClick={confirmLogout} 
                className="btn btn-danger"
                style={{ padding: '0.5rem 1rem', borderRadius: '8px' }}
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

