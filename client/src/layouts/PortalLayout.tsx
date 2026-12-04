import React, { useState } from 'react';
import { Navigate, Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { LayoutDashboard, Heart, Calendar, User, Home, Users, ShieldAlert, Layers, ShieldCheck, Menu, BadgeCheck, Star, ClipboardList, FileText, Receipt, Wallet } from 'lucide-react';

interface PortalLayoutProps {
  allowedRoles: Array<'ADMIN' | 'LANDLORD' | 'TENANT'>;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({ allowedRoles }) => {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
          <>
            <NavLink to="/landlord/dashboard" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <LayoutDashboard size={18} /> Dashboard
            </NavLink>
            <NavLink to="/landlord/rooms" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Home size={18} /> Quản lý phòng trọ
            </NavLink>
            <NavLink to="/landlord/requests" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Calendar size={18} /> Lịch hẹn / Thuê
            </NavLink>
            <NavLink to="/landlord/contracts" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <FileText size={18} /> Quản lý hợp đồng
            </NavLink>
            <NavLink to="/landlord/tenants" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Users size={18} /> Quản lý khách thuê
            </NavLink>
            <NavLink to="/landlord/invoices" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Receipt size={18} /> Quản lý hóa đơn
            </NavLink>
            <NavLink to="/landlord/reviews" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Heart size={18} /> Đánh giá phòng
            </NavLink>
            <NavLink to="/landlord/profile" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <User size={18} /> Hồ sơ cá nhân
            </NavLink>
          </>
        );
      case 'ADMIN':
        return (
          <>
            <NavLink to="/admin/dashboard" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <LayoutDashboard size={18} /> Dashboard
            </NavLink>
            <NavLink to="/admin/users" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Users size={18} /> Quản lý tài khoản
            </NavLink>
            <NavLink to="/admin/rooms" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <ShieldCheck size={18} /> Phê duyệt tin đăng
            </NavLink>
            <NavLink to="/admin/ekyc" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <BadgeCheck size={18} /> Phê duyệt eKYC
            </NavLink>
            <NavLink to="/admin/reports" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <ShieldAlert size={18} /> Xử lý báo cáo
            </NavLink>
            <NavLink to="/admin/contracts" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <FileText size={18} /> Quản lý hợp đồng
            </NavLink>
            <NavLink to="/admin/wallet" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Wallet size={18} /> Quản lý ví cọc
            </NavLink>
            <NavLink to="/admin/rental-requests" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <ClipboardList size={18} /> Lịch hẹn xem phòng
            </NavLink>
            <NavLink to="/admin/reviews" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Star size={18} /> Quản lý đánh giá
            </NavLink>
            <NavLink to="/admin/amenities" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <Layers size={18} /> Danh mục tiện ích
            </NavLink>
            <NavLink to="/admin/profile" className={({ isActive }) => isActive ? 'portal-menu-link active' : 'portal-menu-link'} onClick={handleClick}>
              <User size={18} /> Hồ sơ cá nhân
            </NavLink>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="portal-layout">
      {/* Sidebar wrapper */}
      <aside className={`portal-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="portal-sidebar-header">
          <div className="portal-sidebar-label">Trang cá nhân</div>
          <div className="portal-sidebar-name">{user.fullName}</div>
        </div>
        
        {renderSidebarLinks()}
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
