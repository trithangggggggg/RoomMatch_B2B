import { BACKEND_URL } from '../../apis/endpoints';
import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { LogOut, User, LayoutDashboard, Menu as MenuIcon, X as XIcon, Heart, ChevronDown, Bell, Sun, Moon } from 'lucide-react';
import api from '../../apis/axiosClient';
import logo from '../../assets/logo.png';

export const Header: React.FC = () => {
  const { user, logout, showToast, notifications, unreadCount, markAsRead, markAllAsRead, fetchNotifications } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notiOpen, setNotiOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  // Bật tắt giao diện sáng/tối
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Hiệu ứng đổ bóng khi cuộn trang
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Làm mới thông báo định kỳ
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(fetchNotifications, 30000); // 30s
    return () => clearInterval(interval);
  }, [user]);

  // Đóng menu khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (notiRef.current && !notiRef.current.contains(event.target as Node)) {
        setNotiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Đóng menu mobile khi chuyển trang
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [navigate]);

  const handleNotificationClick = async (noti: any) => {
    if (!noti.isRead) {
      await markAsRead(noti.id);
    }
    if (noti.link) {
      setNotiOpen(false);
      navigate(noti.link);
    }
  };

  const handleDeleteNoti = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      fetchNotifications(); // Reload list from backend
      showToast('Đã xóa thông báo', 'success');
    } catch (err) {
      console.error(err);
    }
  };

  const getPortalLink = () => {
    if (!user) return '/';
    if (user.role === 'ADMIN') return '/admin/dashboard';
    if (user.role === 'LANDLORD') return '/landlord/dashboard';
    return '/tenant/dashboard';
  };

  const isPortal = location.pathname?.startsWith('/admin') || 
                   location.pathname?.startsWith('/landlord') || 
                   location.pathname?.startsWith('/tenant');

  return (
    <>
      <nav className={`navbar${scrolled && !isPortal ? ' scrolled' : ''}${isPortal ? ' transparent' : ''}`}>
        <Link to="/" className="navbar-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <img src={logo} alt="RoomMatch" style={{ height: '30px', width: '30px', borderRadius: '8px', objectFit: 'cover' }} />
          Room<span>Match</span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <ul className={`nav-links ${mobileMenuOpen ? 'mobile-open' : ''}`}>
            <li>
              <NavLink to="/" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Trang chủ
              </NavLink>
            </li>
            <li>
              <NavLink to="/rooms" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
                Tìm phòng trọ
              </NavLink>
            </li>
          </ul>

          <div className="nav-actions">


            {/* Theme Toggle */}
            <button 
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} 
              className="btn-icon"
              title="Đổi giao diện"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', background: 'none', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer', color: 'var(--text-main)', transition: 'all 150ms ease' }}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            {user ? (
              <>
                {/* Notifications */}
                <div className="user-menu-container" ref={notiRef}>
                  <button 
                    onClick={() => setNotiOpen(!notiOpen)} 
                    className="btn-icon"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', background: 'none', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer', color: 'var(--text-main)', position: 'relative', transition: 'all 150ms ease' }}
                    title="Thông báo"
                  >
                    <Bell size={17} />
                    {unreadCount > 0 && (
                      <span style={{
                        position: 'absolute',
                        top: '-5px',
                        right: '-5px',
                        background: 'var(--danger)',
                        color: 'white',
                        fontSize: '10px',
                        minWidth: '18px',
                        height: '18px',
                        padding: '0 4px',
                        borderRadius: 'var(--radius-full)',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        lineHeight: 1,
                      }}>
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notiOpen && (
                    <div className="user-dropdown" style={{ width: '340px', padding: '0' }}>
                      <div className="dropdown-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-heading)' }}>Thông báo</span>
                        {unreadCount > 0 && (
                          <button 
                            onClick={() => { markAllAsRead(); showToast('Đã đọc toàn bộ thông báo', 'success'); }} 
                            style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                          >
                            Đọc tất cả
                          </button>
                        )}
                      </div>
                      
                      <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                        {notifications?.length === 0 ? (
                          <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                            Không có thông báo mới
                          </div>
                        ) : (
                          notifications?.map(noti => (
                            <div 
                              key={noti.id} 
                              onClick={() => handleNotificationClick(noti)}
                              style={{
                                padding: '0.75rem 1rem',
                                borderBottom: '1px solid var(--border-light)',
                                cursor: 'pointer',
                                backgroundColor: noti.isRead ? 'transparent' : 'var(--primary-subtle)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.25rem',
                                position: 'relative',
                                transition: 'background-color 150ms ease',
                              }}
                            >
                              <span style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-heading)', paddingRight: '20px' }}>{noti.title}</span>
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-main)', lineHeight: 1.5 }}>{noti.content}</span>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                {new Date(noti.createdAt).toLocaleDateString('vi-VN')}
                              </span>
                              <button 
                                onClick={(e) => handleDeleteNoti(noti.id, e)}
                                className="modal-close-btn"
                                style={{
                                  position: 'absolute',
                                  right: '8px',
                                  top: '8px',
                                  padding: '2px',
                                  fontSize: '12px',
                                }}
                                title="Xóa"
                              >
                                ✕
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Avatar Menu Dropdown */}
                <div className="user-menu-container" ref={dropdownRef}>
                  <button onClick={() => setUserDropdownOpen(!userDropdownOpen)} className="user-avatar-btn">
                    {user.avatar && !avatarError ? (
                      <img 
                        key={user.avatar}
                        src={user.avatar.startsWith('http://') ? user.avatar.replace('http://', 'https://') : (user.avatar.startsWith('http') ? user.avatar : `${BACKEND_URL}${user.avatar}`)}
                        className="avatar" 
                        alt={user.fullName}
                        onError={() => setAvatarError(true)}
                      />
                    ) : (
                      <div className="avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--primary)', fontSize: '0.85rem' }}>
                        {user.fullName?.substring(0, 1).toUpperCase() || 'U'}
                      </div>
                    )}
                    <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                  </button>

                  {userDropdownOpen && (
                    <div className="user-dropdown">
                      <div className="dropdown-header">
                        <div className="dropdown-name">{user.fullName}</div>
                        <div className="dropdown-email">{user.email}</div>
                        <div style={{
                          marginTop: '0.375rem',
                          fontSize: '0.65rem',
                          padding: '2px 8px',
                          background: 'var(--primary-light)',
                          color: 'var(--primary)',
                          borderRadius: 'var(--radius-full)',
                          display: 'inline-block',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}>
                          {user.role === 'ADMIN' ? 'Quản trị viên' : user.role === 'LANDLORD' ? 'Chủ cho thuê' : 'Người thuê trọ'}
                        </div>
                      </div>
                      
                      <button onClick={() => { navigate(getPortalLink()); setUserDropdownOpen(false); }} className="dropdown-item">
                        <LayoutDashboard size={16} /> Dashboard
                      </button>
                      
                      {user.role === 'TENANT' && (
                        <button onClick={() => { navigate('/tenant/favorites'); setUserDropdownOpen(false); }} className="dropdown-item">
                          <Heart size={16} /> Phòng yêu thích
                        </button>
                      )}
                      
                      <button onClick={() => { navigate(user.role === 'ADMIN' ? '/admin/profile' : user.role === 'LANDLORD' ? '/landlord/profile' : '/tenant/profile'); setUserDropdownOpen(false); }} className="dropdown-item">
                        <User size={16} /> Hồ sơ cá nhân
                      </button>
                      
                      <div style={{ borderTop: '1px solid var(--border-light)', margin: '0.25rem 0' }} />
                      
                      <button onClick={() => { logout(); setUserDropdownOpen(false); navigate('/'); }} className="dropdown-item danger">
                        <LogOut size={16} /> Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Đăng nhập</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Đăng ký</Link>
              </>
            )}

            {/* Mobile menu toggle */}
            <button 
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
            >
              {mobileMenuOpen ? <XIcon size={22} /> : <MenuIcon size={22} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Overlay */}
      {mobileMenuOpen && (
        <div className="mobile-nav-overlay open" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-nav-panel" onClick={(e) => e.stopPropagation()}>
            <NavLink 
              to="/" 
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
              onClick={() => setMobileMenuOpen(false)}
            >
              Trang chủ
            </NavLink>
            <NavLink 
              to="/rooms" 
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
              onClick={() => setMobileMenuOpen(false)}
            >
              Tìm phòng trọ
            </NavLink>
          </div>
        </div>
      )}
    </>
  );
};
