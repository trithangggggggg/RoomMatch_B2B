import { LayoutDashboard, Headphones, Home, PanelsTopLeft, BadgeCheck, ShieldAlert, Star, FileText, Calendar, Wallet, Users, Layers, User } from 'lucide-react';

export const adminGroups = [
  { label: 'Điều hành', items: [
    { path: 'dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
    { path: 'concierge', icon: Headphones, label: 'Hỗ trợ & Kiểm chứng' },
    { path: 'rooms', icon: Home, label: 'Tin đăng phòng' },
  ] },
  { label: 'Trang chủ CMS', items: [
    { path: 'homepage', icon: PanelsTopLeft, label: 'Quản lý Trang chủ' },
  ] },
  { label: 'Kiểm duyệt', items: [
    { path: 'ekyc', icon: BadgeCheck, label: 'Xác minh eKYC' },
    { path: 'reports', icon: ShieldAlert, label: 'Báo cáo vi phạm' },
    { path: 'leakage-alerts', icon: ShieldAlert, label: 'Cảnh báo né sàn' },
    { path: 'blacklist', icon: ShieldAlert, label: 'Định danh bị khóa' },
    { path: 'reviews', icon: Star, label: 'Đánh giá phòng' },
  ] },
  { label: 'Giám sát', items: [
    { path: 'contracts', icon: FileText, label: 'Hợp đồng' },
    { path: 'rental-requests', icon: Calendar, label: 'Lịch hẹn xem phòng' },
    { path: 'wallet', icon: Wallet, label: 'Ví cọc' },
  ] },
  { label: 'Hệ thống', items: [
    { path: 'users', icon: Users, label: 'Tài khoản' },
    { path: 'amenities', icon: Layers, label: 'Danh mục tiện ích' },
    { path: 'profile', icon: User, label: 'Hồ sơ cá nhân' },
  ] },
];

