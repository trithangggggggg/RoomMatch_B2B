import { HoldActions, HoldSummary, type HoldInfo } from '../../components/modals/HoldActions';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch, requestStatuses } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Calendar, Check, X, ChevronLeft, ChevronRight, Info, Trash2, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api, { BACKEND_ORIGIN } from '../../apis/axiosClient';
import { ViewingRequestDetailModal } from '../../components/modals/ViewingRequestDetailModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import Swal from 'sweetalert2';

interface Request extends HoldInfo {
  id: number;
  room: {
    id: number;
    roomName: string;
    price: number;
    address?: string;
    area?: number;
    floorNumber?: number;
    roomNumber?: string;
  };
  tenant: {
    id: number;
    fullName: string;
    phoneNumber: string;
    email: string;
    avatar?: string;
  };
  message?: string;
  preferredViewingTime?: string;
  status: string;
  rejectReason?: string;
  landlordCancelledAt?: string;
  createdAt: string;
}

export const LandlordRequests: React.FC = () => {
  const { showToast } = useAuth();
  const { startConversationWith } = useChat();
  
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Modal xóa yêu cầu
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Modal xem chi tiết
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [requestDetail, setRequestDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const handleChatWithTenant = async (tenantId?: number, roomId?: number) => {
    if (!tenantId) {
      showToast('Không tìm thấy thông tin khách thuê', 'error');
      return;
    }
    await startConversationWith(tenantId, roomId);
  };

  const { data, isPending: loading, refetch } = usePortalQuery<PortalPage<Request>>('requests', `/rental-requests/landlord?size=1000`);
  const requests = data?.content ?? [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredRequests = requests.filter(req => !tableFilter || (req.status) === tableFilter).filter(req => 
    !searchQuery ||
    req.tenant?.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    req.tenant?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    req.tenant?.phoneNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    req.room?.roomName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredRequests.length / ITEMS_PER_PAGE);
  const displayedRequests = filteredRequests.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const cancelPaid = async (id: number) => {
    const result = await Swal.fire({
      title: 'Hủy giao dịch đã cọc LH' + id + '?', icon: 'warning',
      text: 'Bạn sẽ bị trừ 5 điểm uy tín. Admin sẽ đối soát để hoàn cọc cho khách.',
      showCancelButton: true, cancelButtonText: 'Giữ lịch', confirmButtonText: 'Hủy lịch', focusCancel: true,
    });
    if (!result.isConfirmed) return;
    setActionLoading(true);
    try {
      await api.put('/rental-requests/' + id + '/cancel-paid-viewing');
      showToast('Đã hủy lịch và thông báo cho Admin hoàn cọc.', 'success');
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Không thể hủy lịch.', 'error');
    } finally { setActionLoading(false); }
  };

  const handleAccept = async (id: number) => {
    try {
      await api.put(`/rental-requests/${id}/status?status=ACCEPTED`);
      showToast('Đã duyệt lịch xem phòng', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Thao tác thất bại', 'error');
    }
  };

  const handleOpenRejectModal = (id: number) => {
    setSelectedRequestId(id);
    setRejectModalOpen(true);
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequestId || !rejectReason.trim()) {
      showToast('Vui lòng nhập lý do từ chối', 'warning');
      return;
    }

    setActionLoading(true);
    try {
      await api.put(`/rental-requests/${selectedRequestId}/status?status=REJECTED&rejectReason=${encodeURIComponent(rejectReason)}`);
      showToast('Đã từ chối yêu cầu thuê trọ', 'success');
      setRejectModalOpen(false);
      setRejectReason('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Thao tác thất bại', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDeleteModal = (id: number) => {
    setSelectedRequestId(id);
    setDeleteModalOpen(true);
  };

  const handleDeleteRequest = async () => {
    if (!selectedRequestId) return;
    
    setActionLoading(true);
    try {
      await api.delete(`/rental-requests/${selectedRequestId}`);
      showToast('Đã xóa lịch hẹn', 'success');
      setDeleteModalOpen(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể xóa lịch hẹn', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewDetail = async (id: number) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setRequestDetail(null);
    try {
      const res = await api.get(`/rental-requests/${id}`);
      setRequestDetail(res.data);
    } catch {
      showToast('Không thể tải chi tiết lịch hẹn', 'error');
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };



  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div>
      <div className="portal-title-row">
        <h2>Yêu cầu xem & thuê phòng trọ</h2>
      </div>

      {requests.length > 0 && (
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm theo tên khách, email, phòng..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={requestStatuses} />
      )}

      {requests.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Bạn chưa nhận được yêu cầu xem phòng hay đặt lịch thuê nào.
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="empty-state" style={{ padding: '4rem 2rem' }}>
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có yêu cầu thuê nào phù hợp với từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <>
          <div className="table-container desktop-only-table">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Mã & Khách thuê</th>
                  <th>Phòng trọ</th>
                  <th>Lịch hẹn & Cọc</th>
                  <th>Lời nhắn</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {displayedRequests.map(req => {
                  const fmtTime = (t?: string) => {
                    if (!t) return 'Không yêu cầu';
                    const d = new Date(t);
                    return Number.isNaN(d.getTime()) ? t : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
                  };
                  return (
                  <tr key={req.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        {req.tenant.avatar ? (
                          <img 
                            src={req.tenant.avatar.startsWith('http') ? req.tenant.avatar : `${BACKEND_ORIGIN}${req.tenant.avatar}`} 
                            alt={req.tenant.fullName} 
                            style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} 
                          />
                        ) : (
                          <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.9rem', flexShrink: 0 }}>
                            {req.tenant.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-light)', padding: '1px 6px', borderRadius: '6px' }}>LH{req.id}</span>
                            <span style={{ fontWeight: 650, color: 'var(--text-heading)' }}>{req.tenant.fullName}</span>
                          </div>
                          <div className="table-subtext">📞 {req.tenant.phoneNumber || '—'} · {req.tenant.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Link to={`/rooms/${req.room.id}`} style={{ fontWeight: 650, color: 'var(--text-heading)', textDecoration: 'none' }}>
                        {req.room.roomName}
                      </Link>
                      <div className="table-subtext" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                        {req.room.price.toLocaleString('vi-VN')} đ/tháng
                      </div>
                    </td>
                    <td className="table-cell-nowrap">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600, color: 'var(--text-heading)' }}>
                        <Calendar size={14} style={{ color: 'var(--primary)' }} />
                        <span>{req.holdStage && !req.viewingAt ? 'Đặt trực tiếp' : fmtTime(req.preferredViewingTime)}</span>
                      </div>
                      <HoldSummary item={req} />
                    </td>
                    <td style={{ maxWidth: '220px', fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                      {req.message || '—'}
                    </td>
                    <td className="table-cell-nowrap">
                      <StatusBadge status={req.status} type="request" />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', alignItems: 'flex-end' }}>
                        <div className="table-action-group" style={{ justifyContent: 'flex-end' }}>
                          <button 
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                            onClick={() => handleViewDetail(req.id)}
                            title="Xem chi tiết"
                          >
                            <Info size={14} /> Chi tiết
                          </button>

                          {req.tenant?.id && (
                            <button 
                              className="btn btn-outline btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: 'var(--primary)', borderColor: 'var(--primary)' }}
                              onClick={() => handleChatWithTenant(req.tenant.id, req.room.id)}
                              title="Nhắn tin cho khách thuê"
                            >
                              <MessageCircle size={14} /> Nhắn tin
                            </button>
                          )}

                          <HoldActions item={req} role="LANDLORD" refresh={refetch} />
                      {req.status === 'DEPOSIT_CONFIRMED' && req.holdStage !== 'CREDITED' && (req.landlordCancelledAt
                            ? <small>Đã hủy, chờ hoàn cọc</small>
                            : <button className="btn btn-outline btn-sm" disabled={actionLoading} onClick={() => cancelPaid(req.id)}>Hủy giữ phòng</button>)}
                          {req.status === 'PENDING' && req.holdStage !== 'INTERESTED' ? (
                            <>
                              <button 
                                onClick={() => handleAccept(req.id)}
                                className="btn btn-primary btn-sm"
                                title="Chấp nhận"
                                style={{ backgroundColor: 'var(--success)', padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                              >
                                <Check size={14} /> Duyệt
                              </button>
                              <button 
                                onClick={() => handleOpenRejectModal(req.id)}
                                className="btn btn-danger btn-sm"
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                title="Từ chối"
                              >
                                <X size={14} /> Từ chối
                              </button>
                            </>
                          ) : !req.depositAmount && ['CANCELLED','REJECTED'].includes(req.status) && (
                            <button
                              className="btn btn-danger btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                              onClick={() => handleOpenDeleteModal(req.id)}
                              title="Xóa yêu cầu cũ"
                            >
                              <Trash2 size={14} /> Xóa
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact Request Cards — Tap to open full Detail Modal (<= 768px only) */}
          <div className="mobile-only-cards" aria-label="Danh sách lịch hẹn di động">
            {displayedRequests.map(req => {
              const fmtShort = (t?: string) => {
                if (!t) return 'Chưa hẹn giờ';
                const d = new Date(t);
                return Number.isNaN(d.getTime()) ? t : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
              };
              return (
                <article
                  key={req.id}
                  className="m-req-compact"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleViewDetail(req.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleViewDetail(req.id); } }}
                >
                  {req.tenant.avatar ? (
                    <img
                      src={req.tenant.avatar.startsWith('http') ? req.tenant.avatar : `${BACKEND_ORIGIN}${req.tenant.avatar}`}
                      alt={req.tenant.fullName}
                      className="m-card-avatar"
                    />
                  ) : (
                    <div className="m-card-avatar">{req.tenant.fullName.charAt(0).toUpperCase()}</div>
                  )}

                  <div className="m-card-body">
                    <div className="m-req-row1">
                      <span className="m-req-code">LH{req.id}</span>
                      <span className="m-req-name">{req.tenant.fullName}</span>
                    </div>
                    <div className="m-req-row2">{req.room.roomName}</div>
                    <div className="m-req-row3">
                      <span className="m-req-time">
                        <Calendar size={12} style={{ color: 'var(--primary)' }} />
                        {req.holdStage && !req.viewingAt ? 'Đặt trực tiếp' : fmtShort(req.preferredViewingTime)}
                      </span>
                      <StatusBadge status={req.status} type="request" />
                    </div>
                    <HoldSummary item={req} />
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
                      <HoldActions item={req} role="LANDLORD" refresh={refetch} />
                      {req.status === 'DEPOSIT_CONFIRMED' && req.holdStage !== 'CREDITED' && !req.landlordCancelledAt &&
                        <button className="btn btn-outline btn-sm" disabled={actionLoading} onClick={() => cancelPaid(req.id)}>Hủy giữ phòng</button>}
                    </div>
                    {req.status === 'PENDING' && req.holdStage !== 'INTERESTED' && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }} onClick={e => e.stopPropagation()}>
                        <button type="button" onClick={() => handleAccept(req.id)} className="btn btn-primary btn-sm" style={{ padding: '4px 10px', fontSize: '12px' }}>
                          <Check size={13} /> Duyệt
                        </button>
                        <button type="button" onClick={() => handleOpenRejectModal(req.id)} className="btn btn-danger btn-sm" style={{ padding: '4px 10px', fontSize: '12px' }}>
                          <X size={13} /> Từ chối
                        </button>
                      </div>
                    )}
                  </div>

                  <ChevronRight size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} aria-hidden="true" />
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
              <button 
                disabled={currentPage === 1} 
                onClick={() => setCurrentPage(currentPage - 1)}
                className="btn btn-outline btn-sm"
              >
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Trang {currentPage} / {totalPages}
              </span>
              <button 
                disabled={currentPage === totalPages} 
                onClick={() => setCurrentPage(currentPage + 1)}
                className="btn btn-outline btn-sm"
              >
                Sau <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Reject Reason Modal */}
      {rejectModalOpen && (
        <div className="modal-overlay" onClick={() => !actionLoading && setRejectModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Từ chối yêu cầu thuê phòng</h3>
              <button type="button" className="close-btn" aria-label="Đóng" disabled={actionLoading} onClick={() => setRejectModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            
            <form onSubmit={handleRejectSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="reject-reason">Lý do từ chối yêu cầu *</label>
                  <textarea
                    id="reject-reason"
                    rows={4}
                    className="input-control"
                    placeholder="Nhập lý do gửi người thuê (ví dụ: phòng đã được cọc, thời gian hẹn không phù hợp...)"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    disabled={actionLoading}
                    required
                  />
                </div>
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setRejectModalOpen(false)} disabled={actionLoading}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-danger btn-sm" disabled={actionLoading}>
                  {actionLoading ? 'Đang gửi...' : 'Xác nhận từ chối'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div className="modal-overlay" onClick={() => !actionLoading && setDeleteModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, color: 'var(--danger)' }}>Xóa lịch sử hẹn</h3>
              <button type="button" className="close-btn" aria-label="Đóng" disabled={actionLoading} onClick={() => setDeleteModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            
            <div className="modal-body">
              <p>Bạn có chắc chắn muốn xóa lịch hẹn này khỏi danh sách không? Hành động này không thể hoàn tác.</p>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setDeleteModalOpen(false)} disabled={actionLoading}>
                Quay lại
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleDeleteRequest} disabled={actionLoading}>
                {actionLoading ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <ViewingRequestDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        loading={detailLoading}
        requestDetail={requestDetail}
        userRole="LANDLORD"
        onStartChat={(partnerId, roomId) => handleChatWithTenant(partnerId, roomId)}
      />
    </div>
  );
};

