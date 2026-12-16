import { adminGroups } from './adminNavigation';
import React, { useEffect, useState } from 'react';
import { Navigate, Outlet, NavLink } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { LayoutDashboard, Heart, Calendar, User, Home, Users, Menu, PanelLeftClose, PanelLeftOpen, ChevronsLeft, ChevronsRight, FileText, Receipt, HelpCircle, ShieldAlert, LayoutGrid, X } from 'lucide-react';
import { getTourStorageKey, OnboardingTour } from '../components/OnboardingTour';
import './AdminLayout.css';
import './PortalMobile.css';

const tenantLinks = [
  { to: '/tenant/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/tenant/favorites', icon: Heart, label: 'Phòng yêu thích' },
  { to: '/tenant/requests', icon: Calendar, label: 'Lịch hẹn xem phòng' },
  { to: '/tenant/contracts', icon: FileText, label: 'Hợp đồng của tôi' },
  { to: '/tenant/invoices', icon: Receipt, label: 'Hóa đơn / Thanh toán' },
  { to: '/tenant/profile', icon: User, label: 'Hồ sơ cá nhân' },
];

const landlordBottomTabs = [
  { to: '/landlord/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/landlord/rooms', icon: Home, label: 'Phòng' },
  { to: '/landlord/requests', icon: Calendar, label: 'Lịch hẹn' },
  { to: '/landlord/invoices', icon: Receipt, label: 'Hóa đơn' },
];

const tenantBottomTabs = [
  { to: '/tenant/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/tenant/favorites', icon: Heart, label: 'Yêu thích' },
  { to: '/tenant/requests', icon: Calendar, label: 'Lịch hẹn' },
  { to: '/tenant/invoices', icon: Receipt, label: 'Hóa đơn' },
];

const landlordLinks = [
  { to: '/landlord/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { to: '/landlord/rooms', icon: Home, label: 'Quản lý phòng trọ' },
  { to: '/landlord/requests', icon: Calendar, label: 'Lịch hẹn / Thuê' },
  { to: '/landlord/leakage-alerts', icon: ShieldAlert, label: 'Kháng nghị' },
  { to: '/landlord/contracts', icon: FileText, label: 'Quản lý hợp đồng' },
  { to: '/landlord/tenants', icon: Users, label: 'Quản lý khách thuê' },
  { to: '/landlord/invoices', icon: Receipt, label: 'Quản lý hóa đơn' },
  { to: '/landlord/reviews', icon: Heart, label: 'Đánh giá phòng' },
  { to: '/landlord/profile', icon: User, label: 'Hồ sơ cá nhân' },
];

interface PortalLayoutProps {
  allowedRoles: Array<'ADMIN' | 'LANDLORD' | 'TENANT'>;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({ allowedRoles }) => {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isTourRole = user?.role === 'TENANT' || user?.role === 'LANDLORD';
  useEffect(() => {
    if (!user || !isTourRole) return;
    const handleOpen = () => {
      setCollapsed(false);
      setSidebarOpen(false);
      setTourOpen(true);
    };
    window.addEventListener('roommatch:open-tour', handleOpen);
    const key = getTourStorageKey(user.role as 'TENANT' | 'LANDLORD', user.id);
    let timer: number | undefined;
    if (!localStorage.getItem(key)) {
      timer = window.setTimeout(() => setTourOpen(true), 450);
    }
    return () => {
      window.removeEventListener('roommatch:open-tour', handleOpen);
      if (timer) window.clearTimeout(timer);
    };
  }, [user, isTourRole]);

  if (loading) {
    return (
      <div style={{ padding: '6rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        <div className="skeleton-box" style={{ width: '200px', height: '20px', margin: '0 auto' }} />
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
        return (
          <>
            <div className="admin-sidebar-top">
              <span className="admin-sidebar-title">Quản trị hệ thống</span>
              <button
                type="button"
                className="admin-nav-toggle"
                aria-controls="admin-navigation"
                aria-expanded={!collapsed}
                aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                onClick={() => setCollapsed(value => !value)}
              >
                {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
              </button>
            </div>
            <nav className="admin-navigation" id="admin-navigation" aria-label="Điều hướng quản trị">
              {adminGroups.map(group => (
                <div key={group.label} className="admin-nav-group">
                  <div className="admin-nav-heading">
                    <span className="admin-nav-label">{group.label}</span>
                  </div>
                  {group.items.map(({ path, icon: Icon, label }) => (
                    <NavLink
                      key={path}
                      to={'/admin/' + path}
                      title={label}
                      aria-label={label}
                      onClick={handleClick}
                      className={({ isActive }) => 'portal-menu-link' + (isActive ? ' active' : '')}
                    >
                      <Icon size={18} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </div>
              ))}
            </nav>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div data-collapsed={collapsed} className={user.role === 'LANDLORD' ? 'portal-layout landlord-portal has-mobile-bottom-nav' : user.role === 'ADMIN' ? 'portal-layout admin-portal' : 'portal-layout tenant-portal has-mobile-bottom-nav'}>
      {/* Sidebar wrapper */}
      {sidebarOpen && user.role === 'ADMIN' && <button className="admin-scrim" aria-label="Đóng menu" onClick={()=>setSidebarOpen(false)}/>}
      <aside onKeyDown={e=>{if(e.key==='Escape')setSidebarOpen(false)}} className={`portal-sidebar${sidebarOpen ? ' open' : ''}`}>
        {user.role !== 'ADMIN' && <div className="portal-sidebar-header">
          <div className="portal-sidebar-label">Trang cá nhân</div>
          <div className="portal-sidebar-name">{user.fullName}</div>
        </div>}
        
        {renderSidebarLinks()}
        {isTourRole && (
          <button
            type="button"
            className="portal-tour-trigger"
            title="Xem hướng dẫn sử dụng"
            onClick={() => {
              setCollapsed(false);
              setSidebarOpen(false);
              setTourOpen(true);
            }}
          >
            <HelpCircle size={17} aria-hidden="true" />
            <span>Hướng dẫn sử dụng</span>
          </button>
        )}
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
            className="portal-mobile-toggle" aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu size={18} />
            {sidebarOpen ? 'Ẩn menu' : 'Hiện menu điều hướng'}
          </button>
          
          <Outlet />
        </div>
      </main>

      {isTourRole && (
        <>
          {/* Mobile Bottom Navigation Bar (<= 768px only) */}
          <nav className="portal-bottom-nav" aria-label="Điều hướng chính di động">
            {(user.role === 'LANDLORD' ? landlordBottomTabs : tenantBottomTabs).map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) => `portal-bottom-tab${isActive ? ' active' : ''}`}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              className={`portal-bottom-tab${drawerOpen ? ' active' : ''}`}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(v => !v)}
            >
              <LayoutGrid size={20} aria-hidden="true" />
              <span>Thêm</span>
            </button>
          </nav>

          {/* Mobile Drawer for full portal menu */}
          {drawerOpen && (
            <div className="portal-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
              <aside
                className="portal-mobile-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Menu quản lý"
                onClick={e => e.stopPropagation()}
              >
                <div className="portal-drawer-head">
                  <div>
                    <div className="portal-drawer-role">
                      {user.role === 'LANDLORD' ? 'Chủ cho thuê' : 'Người thuê phòng'}
                    </div>
                    <div className="portal-drawer-name">{user.fullName}</div>
                  </div>
                  <button
                    type="button"
                    className="close-btn"
                    aria-label="Đóng menu"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="portal-drawer-links">
                  {(user.role === 'LANDLORD' ? landlordLinks : tenantLinks).map(({ to, icon: Icon, label }) => (
                    <NavLink
                      key={to}
                      to={to}
                      onClick={() => setDrawerOpen(false)}
                      className={({ isActive }) => `portal-drawer-link${isActive ? ' active' : ''}`}
                    >
                      <Icon size={18} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </div>

                <button
                  type="button"
                  className="portal-drawer-tour"
                  onClick={() => {
                    setDrawerOpen(false);
                    setTourOpen(true);
                  }}
                >
                  <HelpCircle size={17} aria-hidden="true" />
                  <span>Hướng dẫn sử dụng</span>
                </button>
              </aside>
            </div>
          )}

          <OnboardingTour
            role={user.role as 'TENANT' | 'LANDLORD'}
            userId={user.id}
            ekycStatus={user.ekycStatus}
            open={tourOpen}
            onClose={() => setTourOpen(false)}
          />
        </>
      )}
    </div>
  );
};
