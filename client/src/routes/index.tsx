import { Routes, Route, Navigate } from 'react-router-dom';
import { PortalLayout } from '../layouts/PortalLayout';
import { useAuth } from '../store/AuthContext';

// Public pages
import { Home } from '../pages/Home';
import { Rooms } from '../pages/Rooms';
import { RoomDetails } from '../pages/RoomDetails';

// Auth pages
import { Login } from '../pages/auth/Login';
import { AdminLogin } from '../pages/auth/AdminLogin';
import { Register } from '../pages/auth/Register';
import { TenantRegister } from '../pages/auth/TenantRegister';
import { LandlordRegister } from '../pages/auth/LandlordRegister';
import { ForgotPassword } from '../pages/auth/ForgotPassword';
import { OAuth2RedirectHandler } from '../pages/auth/OAuth2RedirectHandler';

// Profile pages
import { Profile } from '../pages/profile/Profile';

// Tenant pages
import { TenantDashboard } from '../pages/tenant/TenantDashboard';
import { TenantFavorites } from '../pages/tenant/TenantFavorites';
import { TenantRequests } from '../pages/tenant/TenantRequests';
import { TenantContracts } from '../pages/tenant/TenantContracts';
import { TenantInvoices } from '../pages/tenant/TenantInvoices';

// Landlord pages
import { LandlordDashboard } from '../pages/landlord/LandlordDashboard';
import { LandlordRooms } from '../pages/landlord/LandlordRooms';
import { LandlordAddRoom } from '../pages/landlord/LandlordAddRoom';
import { LandlordEditRoom } from '../pages/landlord/LandlordEditRoom';
import { LandlordRequests } from '../pages/landlord/LandlordRequests';
import { LandlordReviews } from '../pages/landlord/LandlordReviews';
import { LandlordContracts } from '../pages/landlord/LandlordContracts';
import { LandlordTenants } from '../pages/landlord/LandlordTenants';
import { LandlordInvoices } from '../pages/landlord/LandlordInvoices';

// Admin pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { AdminUsers } from '../pages/admin/AdminUsers';
import { AdminRooms } from '../pages/admin/AdminRooms';
import { AdminReports } from '../pages/admin/AdminReports';
import { AdminAmenities } from '../pages/admin/AdminAmenities';
import { AdminEkycReview } from '../pages/admin/AdminEkycReview';
import { AdminReviews } from '../pages/admin/AdminReviews';
import { AdminRentalRequests } from '../pages/admin/AdminRentalRequests';
import { AdminContracts } from '../pages/admin/AdminContracts';
import { AdminWallet } from '../pages/admin/AdminWallet';

const GuestRoute = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  if (user) {
    if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'LANDLORD') return <Navigate to="/landlord/dashboard" replace />;
    return <Navigate to="/tenant/dashboard" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes = () => {
  return (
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
        <Route path="rooms" element={<AdminRooms />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="ekyc" element={<AdminEkycReview />} />
        <Route path="amenities" element={<AdminAmenities />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="rental-requests" element={<AdminRentalRequests />} />
        <Route path="contracts" element={<AdminContracts />} />
        <Route path="wallet" element={<AdminWallet />} />
        <Route path="profile" element={<Profile />} />
        <Route path="" element={<Navigate to="dashboard" replace />} />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
