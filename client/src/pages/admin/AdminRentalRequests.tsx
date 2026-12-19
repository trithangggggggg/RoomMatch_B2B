import { HoldActions, HoldSummary, type HoldInfo } from '../../components/modals/HoldActions';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Search, ChevronLeft, ChevronRight, Eye, X, ClipboardList, CheckCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { feedbackLabels, type ViewingFeedback } from '../../components/modals/ViewingFeedbackModal';

interface RentalRequest extends HoldInfo {
  id: number;
  tenant: {
    id: number;
    fullName: string;
    email: string;
    phoneNumber: string;
  };
  room: {
    id: number;
    roomName: string;
    address: string;
    landlord: {
      id: number;
      fullName: string;
      phoneNumber: string;
    }
  };
  message: string;
  preferredViewingTime: string;
  status: string;
  postViewingFeedback?: ViewingFeedback;
  rejectReason?: string;
  createdAt: string;
  updatedAt: string;
}

export const AdminRentalRequests: React.FC = () => {
  const { showToast } = useAuth();

  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Search
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const latestRequest = React.useRef(0);
  const [params, setParams] = useSearchParams();
  const stage = params.get('stage') || '';
  const statusFilter = params.get('status') || '';
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal Xem chi tiết
  const [viewRequest, setViewRequest] = useState<RentalRequest | null>(null);

  const [actionLoading, setActionLoading] = useState(false);

  const handleConfirmDeposit = async (requestId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận duyệt cọc giữ phòng',
      text: 'Bạn có chắc chắn đã nhận được tiền cọc giữ phòng cho lịch hẹn này không?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#10b981'
    });

    if (result.isConfirmed) {
      try {
        setActionLoading(true);
        await api.put(`/rental-requests/${requestId}/admin-confirm-deposit`);
        showToast('Duyệt cọc giữ phòng thành công! Phòng đã được giữ.', 'success');
        fetchRequests();
      } catch (err: any) {
        showToast(err.response?.data?.message || 'Phê duyệt cọc thất bại', 'error');
      } finally {
        setActionLoading(false);
      }
    }
  };

  const fetchRequests = React.useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      let query = `/admin/rental-requests?page=${page}&size=10`;
      if (appliedSearch) query += `&search=${encodeURIComponent(appliedSearch)}`;
      if (stage) query += '&stage=' + encodeURIComponent(stage);
      if (statusFilter) query += `&status=${statusFilter}`;
      const res = await api.get(query);
      if (request !== latestRequest.current) return;
      setRequests(res.data.content || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error(err);
      showToast('Không thể tải danh sách yêu cầu thuê', 'error');
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [page, stage, statusFilter, appliedSearch, showToast]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(search);
    if (page === 0 && search === appliedSearch) void fetchRequests();
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return 'badge-displaying';
      case 'REJECTED': return 'badge-rented';
      case 'PENDING': return 'badge-draft';
      case 'CANCELLED': return 'badge-hidden';
      case 'DEPOSIT_SUBMITTED': return 'badge-hidden';
      case 'DEPOSIT_CONFIRMED': return 'badge-displaying';
      default: return 'badge-hidden';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return 'Chủ trọ đồng ý';
      case 'REJECTED': return 'Bị từ chối';
      case 'PENDING': return 'Chờ xử lý';
      case 'CANCELLED': return 'Đã hủy';
      case 'DEPOSIT_SUBMITTED': return 'Chờ duyệt cọc';
      case 'DISBURSED': return 'Đã gộp vào kỳ đầu';
      case 'REFUNDED': return 'Đã hoàn cọc';
      case 'DEPOSIT_CONFIRMED': return 'Đã giữ phòng';
      default: return 'Không rõ';
    }
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Giám sát Yêu cầu Thuê phòng</h2>
      </div>

      <div className="mobile-filters" style={{
        display: 'flex',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '12px',
        alignItems: 'end',
        backgroundColor: 'var(--bg-card)',
        padding: '1.25rem',
        borderRadius: '12px',
        border: '1px solid var(--border-color)'
      }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: 2, minWidth: '280px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input-control"
              style={{ paddingLeft: '2.5rem' }}
              placeholder="Tìm theo tên người thuê, phòng trọ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">Tìm</button>
        </form>

        <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
          <select
            className="input-control"
            aria-label="Lọc yêu cầu" value={stage ? 'stage-' + stage : statusFilter}
            onChange={(e) => { setParams(e.target.value.startsWith('stage-') ? { stage: e.target.value.slice(6) } : e.target.value ? { status: e.target.value } : {}); setPage(0); }}
          >
            <option value="">-- Tất cả trạng thái --</option>
            <optgroup label="Giữ phòng">
                <option value="stage-INTERESTED">Chờ duyệt giữ phòng</option>
                <option value="stage-PAYMENT_DUE">Chờ chuyển cọc</option>
                <option value="stage-VERIFYING">Kiểm tra chuyển khoản</option>
                <option value="stage-SIGNING">Chờ ký hợp đồng</option>
                <option value="stage-REVIEW">Cần đối soát</option>
              </optgroup>
              <option value="PENDING">Chờ xử lý</option>
            <option value="ACCEPTED">Chủ trọ đồng ý</option>
            <option value="REJECTED">Bị từ chối</option>
            <option value="CANCELLED">Đã hủy</option>
            <option value="DEPOSIT_SUBMITTED">Chờ duyệt cọc</option>
            <option value="REFUNDED">Đã hoàn cọc</option><option value="DISBURSED">Đã gộp vào kỳ đầu</option>
            <option value="DEPOSIT_CONFIRMED">Đã giữ phòng</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : requests.length === 0 ? (
        <div style={{ padding: '16px', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Không tìm thấy yêu cầu thuê nào.
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Người thuê (Tenant)</th>
                  <th>Phòng trọ</th>
                  <th>Thời gian mong muốn</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {requests.map(req => (
                  <tr key={req.id}>
                    <td data-mobile="title">
                      <small>LH{req.id} · </small><span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{req.tenant.fullName}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SĐT: {req.tenant.phoneNumber}</div>
                    </td>
                    <td data-label="Phòng trọ">
                      <Link to={`/rooms/${req.room.id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {req.room.roomName}
                      </Link>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Chủ trọ: {req.room.landlord.fullName}</div>
                    </td>
                    <td data-label="Lịch hẹn">
                      <div style={{ fontWeight: 500 }}>
                        {req.holdStage && !req.viewingAt ? 'Đặt trực tiếp' : req.preferredViewingTime ? new Date(req.preferredViewingTime).toLocaleString('vi-VN') : 'Sớm nhất có thể'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Gửi lúc: {new Date(req.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td data-mobile="state">
                      <span className={`card-badge ${getStatusBadgeClass(req.status)}`} style={{ position: 'relative' }}>
                        {getStatusLabel(req.status)}
                      </span>
                      <HoldSummary item={req} />
                    {req.postViewingFeedback && <div><small>LH{req.id} · {req.holdStage === 'VIEWING' && req.postViewingFeedback === 'MISMATCH_OR_UNAVAILABLE' ? 'Phòng sai mô tả hoặc đã hết' : feedbackLabels[req.postViewingFeedback]}</small></div>}
                      {req.postViewingFeedback === 'MISMATCH_OR_UNAVAILABLE' && req.status === 'DEPOSIT_CONFIRMED' &&
                        <Link to="/admin/wallet">Xem cọc trong ví</Link>}
                    </td>
                    <td data-mobile="actions">
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button onClick={() => setViewRequest(req)} className="btn btn-outline btn-sm" title="Xem chi tiết">
                          <Eye size={14} /> Chi tiết
                        </button>
                        <HoldActions item={req} role="ADMIN" refresh={fetchRequests} />
                      {req.holdStage === 'REVIEW' && req.status === 'DEPOSIT_CONFIRMED' && <Link to="/admin/wallet">Đối soát trong ví</Link>}
                      {req.status === 'DEPOSIT_SUBMITTED' && (
                          <button
                            onClick={() => handleConfirmDeposit(req.id)}
                            className="btn btn-sm"
                            style={{ backgroundColor: '#10b981', color: 'white', display: 'flex', alignItems: 'center', gap: '4px' }}
                            disabled={actionLoading}
                          >
                            <CheckCircle size={14} /> Duyệt cọc giữ phòng
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paging */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '12px' }}>
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="btn btn-outline btn-sm">
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Trang {page + 1} / {totalPages}
              </span>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="btn btn-outline btn-sm">
                Sau <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* View Details Modal */}
      {viewRequest && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ClipboardList size={22} color="var(--primary)" /> 
                Chi tiết Yêu cầu Thuê #{viewRequest.id}
              </h3>
              <button onClick={() => setViewRequest(null)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {/* Cột trái: Thông tin người thuê & phòng */}
                <div>
                  <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Thông tin Người thuê</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '0.5rem', marginBottom: '12px', fontSize: '0.9rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Họ và tên:</span>
                    <span style={{ fontWeight: 600 }}>{viewRequest.tenant.fullName}</span>
                    
                    <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                    <span>{viewRequest.tenant.email}</span>
                    
                    <span style={{ color: 'var(--text-muted)' }}>SĐT:</span>
                    <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{viewRequest.tenant.phoneNumber}</span>
                  </div>

                  <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Thông tin Chủ trọ</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Họ và tên:</span>
                    <span style={{ fontWeight: 600 }}>{viewRequest.room.landlord.fullName}</span>
                    
                    <span style={{ color: 'var(--text-muted)' }}>SĐT:</span>
                    <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{viewRequest.room.landlord.phoneNumber}</span>
                  </div>
                </div>

                {/* Cột phải: Thông tin giao dịch */}
                <div>
                  <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Thông tin Giao dịch</h4>
                  
                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'block' }}>Phòng yêu cầu thuê:</span>
                    <Link to={`/rooms/${viewRequest.room.id}`} style={{ fontWeight: 600, color: 'var(--primary)', display: 'block' }}>
                      {viewRequest.room.roomName}
                    </Link>
                  </div>

                  <div style={{ marginBottom: '0.75rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'block' }}>Thời gian hẹn xem:</span>
                    <span style={{ fontWeight: 600 }}>
                      {viewRequest.preferredViewingTime ? new Date(viewRequest.preferredViewingTime).toLocaleString('vi-VN') : 'Sớm nhất có thể'}
                    </span>
                  </div>

                  <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Trạng thái:</span>
                    <span className={`card-badge ${getStatusBadgeClass(viewRequest.status)}`}>
                      {getStatusLabel(viewRequest.status)}
                    </span>
                  </div>

                  {viewRequest.rejectReason && (
                    <div style={{ marginBottom: '1rem' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'block' }}>Lý do từ chối:</span>
                      <span style={{ fontWeight: 600, color: 'var(--danger)' }}>{viewRequest.rejectReason}</span>
                    </div>
                  )}

                  <div>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'block', marginBottom: '0.25rem' }}>Lời nhắn của người thuê:</span>
                    <div style={{ fontStyle: 'italic', padding: '0.75rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px', fontSize: '0.9rem' }}>
                      "{viewRequest.message}"
                    </div>
                  </div>

                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                * Admin chỉ có quyền giám sát, mọi quyết định chấp nhận/từ chối thuộc về chủ trọ.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
