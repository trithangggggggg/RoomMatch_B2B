import { DashboardSkeleton } from '../components/skeleton/DashboardSkeleton';
import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PortalLayout } from '../layouts/PortalLayout';
import { useAuth } from '../store/AuthContext';

// Keep landing page eager for fast first paint
import { Home } from '../pages/Home';

// Lazy-loaded pages (code splitting)
const Rooms = lazy(() => import('../pages/Rooms').then((m) => ({ default: m.Rooms })));
const RoomDetails = lazy(() => import('../pages/RoomDetails').then((m) => ({ default: m.RoomDetails })));
const LeakageAlerts = lazy(() => import('../pages/LeakageAlerts'));

// Auth pages
const Login = lazy(() => import('../pages/auth/Login').then((m) => ({ default: m.Login })));
const AdminLogin = lazy(() => import('../pages/auth/AdminLogin').then((m) => ({ default: m.AdminLogin })));
const Register = lazy(() => import('../pages/auth/Register').then((m) => ({ default: m.Register })));
const TenantRegister = lazy(() => import('../pages/auth/TenantRegister').then((m) => ({ default: m.TenantRegister })));
const LandlordRegister = lazy(() => import('../pages/auth/LandlordRegister').then((m) => ({ default: m.LandlordRegister })));
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword').then((m) => ({ default: m.ForgotPassword })));
const OAuth2RedirectHandler = lazy(() => import('../pages/auth/OAuth2RedirectHandler').then((m) => ({ default: m.OAuth2RedirectHandler })));

// Profile page
const Profile = lazy(() => import('../pages/profile/Profile').then((m) => ({ default: m.Profile })));

// Tenant pages
const TenantDashboard = lazy(() => import('../pages/tenant/TenantDashboard').then((m) => ({ default: m.TenantDashboard })));
const TenantFavorites = lazy(() => import('../pages/tenant/TenantFavorites').then((m) => ({ default: m.TenantFavorites })));
const TenantRequests = lazy(() => import('../pages/tenant/TenantRequests').then((m) => ({ default: m.TenantRequests })));
const TenantContracts = lazy(() => import('../pages/tenant/TenantContracts').then((m) => ({ default: m.TenantContracts })));
const TenantInvoices = lazy(() => import('../pages/tenant/TenantInvoices').then((m) => ({ default: m.TenantInvoices })));

// Landlord pages
const LandlordDashboard = lazy(() => import('../pages/landlord/LandlordDashboard').then((m) => ({ default: m.LandlordDashboard })));
const LandlordRooms = lazy(() => import('../pages/landlord/LandlordRooms').then((m) => ({ default: m.LandlordRooms })));
const LandlordAddRoom = lazy(() => import('../pages/landlord/LandlordAddRoom').then((m) => ({ default: m.LandlordAddRoom })));
const LandlordEditRoom = lazy(() => import('../pages/landlord/LandlordEditRoom').then((m) => ({ default: m.LandlordEditRoom })));
const LandlordRequests = lazy(() => import('../pages/landlord/LandlordRequests').then((m) => ({ default: m.LandlordRequests })));
const LandlordReviews = lazy(() => import('../pages/landlord/LandlordReviews').then((m) => ({ default: m.LandlordReviews })));
const LandlordContracts = lazy(() => import('../pages/landlord/LandlordContracts').then((m) => ({ default: m.LandlordContracts })));
const LandlordTenants = lazy(() => import('../pages/landlord/LandlordTenants').then((m) => ({ default: m.LandlordTenants })));
const LandlordInvoices = lazy(() => import('../pages/landlord/LandlordInvoices').then((m) => ({ default: m.LandlordInvoices })));

// Admin pages
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminUsers = lazy(() => import('../pages/admin/AdminUsers').then((m) => ({ default: m.AdminUsers })));
const AdminBlacklist = lazy(() => import('../pages/admin/AdminBlacklist').then(m => ({ default: m.AdminBlacklist })));
const AdminRooms = lazy(() => import('../pages/admin/AdminRooms').then((m) => ({ default: m.AdminRooms })));
const AdminReports = lazy(() => import('../pages/admin/AdminReports').then((m) => ({ default: m.AdminReports })));
const AdminAmenities = lazy(() => import('../pages/admin/AdminAmenities').then((m) => ({ default: m.AdminAmenities })));
const AdminEkycReview = lazy(() => import('../pages/admin/AdminEkycReview').then((m) => ({ default: m.AdminEkycReview })));
const AdminReviews = lazy(() => import('../pages/admin/AdminReviews').then((m) => ({ default: m.AdminReviews })));
const AdminRentalRequests = lazy(() => import('../pages/admin/AdminRentalRequests').then((m) => ({ default: m.AdminRentalRequests })));
const AdminContracts = lazy(() => import('../pages/admin/AdminContracts').then((m) => ({ default: m.AdminContracts })));
const AdminHomepageCms = lazy(() => import('../pages/admin/AdminHomepageCms'));
const AdminConciergeRequests = lazy(() => import('../pages/admin/AdminConciergeRequests'));
const AdminWallet = lazy(() => import('../pages/admin/AdminWallet').then((m) => ({ default: m.AdminWallet })));

const RouteFallback = () => <div className="container"><DashboardSkeleton /></div>;

const GuestRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <RouteFallback />;
  if (user) {
    if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'LANDLORD') return <Navigate to="/landlord/dashboard" replace />;
    return <Navigate to="/tenant/dashboard" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/rooms/:id" element={<RoomDetails />} />

        {/* Auth routes (Only accessible to guests) */}
        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/admin/login" element={<GuestRoute><AdminLogin /></GuestRoute>} />

        <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/register/tenant" element={<GuestRoute><TenantRegister /></GuestRoute>} />
        <Route path="/register/landlord" element={<GuestRoute><LandlordRegister /></GuestRoute>} />

        <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
        <Route path="/oauth2/redirect" element={<OAuth2RedirectHandler />} />

        {/* Tenant portal routes */}
        <Route path="/tenant" element={<PortalLayout allowedRoles={['TENANT']} />}>
          <Route path="dashboard" element={<TenantDashboard />} />
          <Route path="favorites" element={<TenantFavorites />} />
          <Route path="requests" element={<TenantRequests />} />
          <Route path="contracts" element={<TenantContracts />} />
          <Route path="invoices" element={<TenantInvoices />} />
          <Route path="profile" element={<Profile />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
        </Route>

        {/* Landlord portal routes */}
        <Route path="/landlord" element={<PortalLayout allowedRoles={['LANDLORD']} />}>
          <Route path="dashboard" element={<LandlordDashboard />} />
          <Route path="rooms" element={<LandlordRooms />} />
          <Route path="rooms/new" element={<LandlordAddRoom />} />
          <Route path="rooms/edit/:id" element={<LandlordEditRoom />} />
          <Route path="requests" element={<LandlordRequests />} />
          <Route path="leakage-alerts" element={<LeakageAlerts />} />
          <Route path="contracts" element={<LandlordContracts />} />
          <Route path="tenants" element={<LandlordTenants />} />
          <Route path="invoices" element={<LandlordInvoices />} />
          <Route path="reviews" element={<LandlordReviews />} />
          <Route path="profile" element={<Profile />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
        </Route>

        {/* Admin portal routes */}
        <Route path="/admin" element={<PortalLayout allowedRoles={['ADMIN']} />}>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="blacklist" element={<AdminBlacklist />} />
          <Route path="rooms" element={<AdminRooms />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="ekyc" element={<AdminEkycReview />} />
          <Route path="amenities" element={<AdminAmenities />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="rental-requests" element={<AdminRentalRequests />} />
          <Route path="leakage-alerts" element={<LeakageAlerts />} />
          <Route path="contracts" element={<AdminContracts />} />
          <Route path="homepage" element={<AdminHomepageCms />} />
          <Route path="concierge" element={<AdminConciergeRequests />} />
          <Route path="wallet" element={<AdminWallet />} />
          <Route path="profile" element={<Profile />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};
