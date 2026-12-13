import React, { useState } from 'react';
import { Navigate, Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { LayoutDashboard, Heart, Calendar, User, Home, Users, ShieldAlert, Layers, Menu, PanelLeftClose, PanelLeftOpen, ChevronsLeft, ChevronsRight, BadgeCheck, Star, FileText, Receipt, Wallet } from 'lucide-react';

const landlordLinks = [
  { to: '/landlord/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/landlord/rooms', icon: Home, label: 'Quản lý phòng trọ' },
  { to: '/landlord/requests', icon: Calendar, label: 'Lịch hẹn / Thuê' },
  { to: '/landlord/contracts', icon: FileText, label: 'Quản lý hợp đồng' },
  { to: '/landlord/tenants', icon: Users, label: 'Quản lý khách thuê' },
  { to: '/landlord/invoices', icon: Receipt, label: 'Quản lý hóa đơn' },
  { to: '/landlord/reviews', icon: Heart, label: 'Đánh giá phòng' },
  { to: '/landlord/profile', icon: User, label: 'Hồ sơ cá nhân' },
];

const adminGroups = [
  { label: 'Điều hành', items: [
    { path: 'dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
    { path: 'rooms', icon: Home, label: 'Tin đăng phòng' },
    { path: 'rental-requests', icon: Calendar, label: 'Lịch hẹn xem phòng' },
    { path: 'contracts', icon: FileText, label: 'Hợp đồng' },
    { path: 'wallet', icon: Wallet, label: 'Ví cọc' },
  ] },
  { label: 'Kiểm duyệt', items: [
    { path: 'ekyc', icon: BadgeCheck, label: 'Xác minh eKYC' },
    { path: 'reports', icon: ShieldAlert, label: 'Báo cáo vi phạm' },
    { path: 'reviews', icon: Star, label: 'Đánh giá phòng' },
  ] },
  { label: 'Hệ thống', items: [
    { path: 'users', icon: Users, label: 'Tài khoản' },
    { path: 'amenities', icon: Layers, label: 'Danh mục tiện ích' },
    { path: 'profile', icon: User, label: 'Hồ sơ cá nhân' },
  ] },
];

interface PortalLayoutProps {
  allowedRoles: Array<'ADMIN' | 'LANDLORD' | 'TENANT'>;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({ allowedRoles }) => {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(false);

  if (loading) {
    return (
      <div style={{ padding: '6rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        <div className="skeleton-line medium" style={{ width: '200px', height: '20px', margin: '0 auto' }} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    if (user.role === 'LANDLORD') return <Navigate to="/landlord/profile" replace />;
    if (user.role === 'TENANT') return <Navigate to="/tenant/profile" replace />;
    if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/" replace />;
  }

  const renderSidebarLinks = () => {
    const handleClick = () => setSidebarOpen(false);
    
    switch (user.role) {
      case 'TENANT':
        return (
          <>
            <NavLink to="/tenant/dashboard" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <LayoutDashboard size={18} /> Dashboard
            </NavLink>
            <NavLink to="/tenant/favorites" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Heart size={18} /> Phòng yêu thích
            </NavLink>
            <NavLink to="/tenant/requests" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Calendar size={18} /> Lịch hẹn xem phòng
            </NavLink>
            <NavLink to="/tenant/contracts" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <FileText size={18} /> Hợp đồng của tôi
            </NavLink>
            <NavLink to="/tenant/invoices" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Receipt size={18} /> Hóa đơn / Thanh toán
            </NavLink>
            <NavLink to="/tenant/profile" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <User size={18} /> Hồ sơ cá nhân
            </NavLink>
          </>
        );
      case 'LANDLORD':
        return (
          <nav className="landlord-navigation" id="landlord-navigation" aria-label="Quản lý chủ trọ">
            {landlordLinks.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} title={label} aria-label={label} onClick={handleClick}
                className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'}>
                <Icon size={18} aria-hidden="true" /><span>{label}</span>
              </NavLink>
            ))}
          </nav>
        );
      case 'ADMIN':
        return <nav className="admin-navigation" id="admin-navigation" aria-label="Điều hướng quản trị">
          {adminGroups.map(group => <div key={group.label} className="admin-nav-group">
            <div className="admin-nav-heading">
              <span className="admin-nav-label">{group.label}</span>
              {group === adminGroups[0] && (
                <button type="button" className="admin-nav-toggle" aria-controls="admin-navigation"
                  aria-expanded={!collapsed} aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                  title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                  onClick={() => setCollapsed(value => !value)}>
                  {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
                </button>
              )}
            </div>
            {group.items.map(({ path, icon: Icon, label }) => <NavLink key={path} to={'/admin/' + path}
              title={label} aria-label={label} onClick={handleClick}
              className={({ isActive }) => 'portal-menu-link' + (isActive ? ' active' : '')}>
              <Icon size={16} aria-hidden="true" /><span>{label}</span>
            </NavLink>)}
          </div>)}
        </nav>;
      default:
        return null;
    }
  };

  return (
    <div data-collapsed={collapsed} className={user.role === 'LANDLORD' ? 'portal-layout landlord-portal' : user.role === 'ADMIN' ? 'portal-layout admin-portal' : 'portal-layout'}>
      {/* Sidebar wrapper */}
      <aside className={`portal-sidebar${sidebarOpen ? ' open' : ''}`}>
        {user.role !== 'ADMIN' && <div className="portal-sidebar-header">
          <div className="portal-sidebar-label">Trang cá nhân</div>
          <div className="portal-sidebar-name">{user.fullName}</div>
        </div>}
        
        {renderSidebarLinks()}
        {user.role === 'LANDLORD' && (
          <button type="button" className="sidebar-collapse" aria-controls="landlord-navigation"
            aria-expanded={!collapsed} aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            onClick={() => setCollapsed(value => !value)}>
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        )}
      </aside>

      {/* Main content viewport */}
      <main className="portal-main">
        <div className="portal-main-inner">
          {/* Mobile toggle — inside main so it's always visible */}
          <button 
            className="portal-mobile-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu size={18} />
            {sidebarOpen ? 'Ẩn menu' : 'Hiện menu điều hướng'}
          </button>
          
          <Outlet />
        </div>
      </main>
    </div>
  );
};
