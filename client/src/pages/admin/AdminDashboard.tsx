import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../apis/queryClient';
import { DashboardSkeleton } from '../../components/skeleton/DashboardSkeleton';
import { SkeletonBox } from '../../components/skeleton/SkeletonBox';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import api from '../../apis/axiosClient';
import './AdminDashboard.css';
import { DisputeSummary } from './EscrowReview';
import type { FirstInvoice } from './SettlementTable';

interface Report {
  id: number;
  room?: { roomName: string };
  reason: string;
  status: string;
}

interface Listing {
  id: number;
  roomName: string;
  landlordName: string;
  price: number;
  status: string;
}
const listingStatus: Record<string, string> = {
  DRAFT: 'Chờ duyệt', DISPLAYING: 'Đang hiển thị', RENTED: 'Đã cho thuê',
  TEMPORARILY_HIDDEN: 'Tạm ẩn', INACTIVE: 'Ngừng hoạt động',
};

interface Wallet {
  firstInvoices: FirstInvoice[];
  confirmedAmount: number;
  pendingAmount: number;
  confirmedCount: number;
  pendingCount: number;
}

function useDashboardData<T>(path: string) {
  const query = useQuery({
    refetchOnMount: 'always',
    refetchInterval: path.startsWith('/admin/wallet') ? 60_000 : false,
    queryKey: [...queryKeys.adminDashboard, path],
    queryFn: ({ signal }) => api.get<T>(path, { signal }).then(r => r.data),
  });
  return { data: query.data, failed: query.isError, pending: query.isPending, retry: () => query.refetch() };
}

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

function Metric({ label, path, to, queue = false }: {
  label: string; path: string; to: string; queue?: boolean;
}) {
  const { data, failed, retry } = useDashboardData<{ totalElements: number } | unknown[]>(path);
  const count = Array.isArray(data) ? data.length : data?.totalElements;
  return <div className="admin-metric">
    <Link to={to}>
      <span>{label}</span>
      <strong className={queue && count ? 'has-work' : ''} aria-label={count == null ? (failed ? 'Chưa tải được' : 'Đang tải') : undefined}>
        {count ?? '—'}
      </strong>
      <ChevronRight size={16} aria-hidden="true" />
    </Link>
    {failed && <button onClick={retry}>Thử tải lại số liệu</button>}
  </div>;
}

export function AdminDashboard() {
  const [days, setDays] = useState(0);
  const wallet = useDashboardData<Wallet>('/admin/wallet?size=1');
  const reports = useDashboardData<{ content: Report[] }>('/admin/reports?size=4');
  const listings = useDashboardData<{ content: Listing[] }>('/admin/rooms?size=5');
  if (wallet.pending && reports.pending && listings.pending) return <DashboardSkeleton />;
  return <div className="admin-overview">
    <header className="admin-page-heading"><h2>Tổng quan quản trị</h2>
      <div><Link to="/admin/amenities">Thêm tiện ích</Link>
        <Link className="btn btn-outline btn-sm" to="/admin/users" state={{ create: true }}>Tạo tài khoản</Link></div>
    </header>
    <section>
      <header><h3>Theo dõi giữ phòng</h3><Link to="/admin/rental-requests">Tất cả yêu cầu</Link></header>
      <div className="hold-queues">
        {[
          ['INTERESTED', 'Chờ chủ trọ duyệt'], ['PAYMENT_DUE', 'Chờ chuyển cọc'],
          ['VERIFYING', 'Kiểm tra chuyển khoản'], ['SIGNING', 'Chờ ký'], ['REVIEW', 'Cần đối soát'],
        ].map(([stage, label]) => {
          const path = '/admin/rental-requests?stage=' + stage;
          return <Metric key={stage} queue={stage === 'REVIEW' || stage === 'VERIFYING'} label={label} path={path + '&size=1'} to={path} />;
        })}
      </div>
    </section>
    <DisputeSummary items={wallet.data?.firstInvoices} />
    <div className="admin-overview-grid">
      <section>
        <header style={{ marginBottom: '6px' }}>
          <h3>Chờ xử lý</h3>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: 'var(--text-muted)', fontWeight: 500 }}>
            <span>Hỗ trợ:</span>
            <select value={days} onChange={e => setDays(Number(e.target.value))}>
              <option value={0}>Tất cả</option>
              <option value={7}>7 ngày qua</option>
              <option value={30}>30 ngày qua</option>
            </select>
          </label>
        </header>
        <Metric queue label="Yêu cầu hỗ trợ mới" path={'/admin/concierge-requests?status=NEW&size=1&days='+days} to={'/admin/concierge?status=NEW&days='+days} />
        <Metric queue label="Tin đăng chờ duyệt" path="/admin/rooms?status=DRAFT&size=1" to="/admin/rooms?status=DRAFT" />
        <Metric queue label="Hồ sơ eKYC chờ duyệt" path="/admin/ekyc/pending?size=1" to="/admin/ekyc" />
        <Metric queue label="Báo cáo chờ xử lý" path="/admin/reports?status=PENDING&size=1" to="/admin/reports?status=PENDING" />
        <Metric queue label="Giao dịch chờ duyệt cọc" path="/admin/rental-requests?status=DEPOSIT_SUBMITTED&size=1" to="/admin/rental-requests?status=DEPOSIT_SUBMITTED" />
      </section>
      <section>
        <header><h3>Ví cọc giữ phòng</h3><Link to="/admin/wallet">Chi tiết ví</Link></header>
        {wallet.failed ? <p role="status">Chưa tải được dữ liệu ví cọc. <button onClick={wallet.retry}>Thử lại</button></p>
          : !wallet.data ? <SkeletonBox height={120} />
          : <>
            <dl className="admin-wallet-totals">
              <div><dt>Tiền cọc đã xác nhận</dt><dd>{currency.format(wallet.data.confirmedAmount)}</dd><Link to="/admin/rental-requests?status=DEPOSIT_CONFIRMED">{wallet.data.confirmedCount} giao dịch đã duyệt</Link></div>
              <div><dt>Tiền cọc chờ duyệt</dt><dd>{currency.format(wallet.data.pendingAmount)}</dd><Link to="/admin/rental-requests?status=DEPOSIT_SUBMITTED">{wallet.data.pendingCount} giao dịch chờ duyệt</Link></div>
            </dl>
            {!wallet.data.confirmedCount && !wallet.data.pendingCount && <p>Chưa có khoản cọc chờ duyệt hoặc đã xác nhận.</p>}
          </>}
      </section>
    </div>
    <section>
      <h3>Thống kê hệ thống</h3>
      <div className="admin-summary">
        <Metric label="Thành viên" path="/admin/users?size=1" to="/admin/users" />
        <Metric label="Phòng trọ" path="/admin/rooms?size=1" to="/admin/rooms" />
        <Metric label="Lịch hẹn xem phòng" path="/admin/rental-requests?size=1" to="/admin/rental-requests" />
        <Metric label="Hợp đồng" path="/v1/contracts/admin?size=1" to="/admin/contracts" />
        <Metric label="Đánh giá phòng" path="/admin/reviews?size=1" to="/admin/reviews" />
        <Metric label="Danh mục tiện ích" path="/amenities" to="/admin/amenities" />
      </div>
    </section>
    <div className="admin-overview-grid admin-records">
    <section>
      <header><h3>Tin đăng mới nhất</h3><Link to="/admin/rooms">Quản lý tin đăng</Link></header>
      {listings.failed ? <p>Chưa tải được tin đăng. <button onClick={listings.retry}>Thử lại</button></p>
        : !listings.data ? <SkeletonBox height={120} />
        : !listings.data.content.length ? <p>Chưa có tin đăng.</p>
        : <ul className="admin-recent-reports">{listings.data.content.map(room => <li key={room.id}>
          <div><strong>{room.roomName}</strong><p>{room.landlordName} · {currency.format(room.price)}/tháng</p></div>
          <div className="admin-row-action"><span>{listingStatus[room.status] ?? room.status}</span>
            <Link aria-label={'Sửa ' + room.roomName} to="/admin/rooms" state={{ editRoom: room }}>Chỉnh sửa</Link></div>
        </li>)}</ul>}
    </section>
    <section>
      <header><h3>Báo cáo vi phạm gần đây</h3><Link to="/admin/reports">Xem tất cả</Link></header>
      {reports.failed ? <p role="status">Chưa tải được báo cáo. <button onClick={reports.retry}>Thử lại</button></p>
        : !reports.data ? <SkeletonBox height={120} />
        : reports.data.content.length === 0 ? <p>Chưa có báo cáo vi phạm.</p>
        : <ul className="admin-recent-reports">{reports.data.content.map(report => <li key={report.id}>
          <div><strong>{report.room?.roomName || 'Phòng chưa xác định'}</strong><p>{report.reason}</p></div>
          <span>{report.status === 'PENDING' ? 'Chờ xử lý' : report.status === 'RESOLVED' ? 'Đã giải quyết' : 'Từ chối'}</span>
          <Link to="/admin/reports" state={{ report }}>{report.status === 'PENDING' ? 'Xử lý' : 'Chi tiết'}</Link>
        </li>)}</ul>}
    </section>
    </div>
  </div>;
}
