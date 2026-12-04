import { BACKEND_URL } from '../../apis/endpoints';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Calendar, Check, X, ChevronLeft, ChevronRight, Info, Trash2, Search, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { ViewingRequestDetailModal } from '../../components/modals/ViewingRequestDetailModal';
import { StatusBadge } from '../../components/common/StatusBadge';

interface Request {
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
  createdAt: string;
}

export const LandlordRequests: React.FC = () => {
  const { showToast } = useAuth();
  const { startConversationWith } = useChat();
  
  const [requests, setRequests] = useState<Request[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [loading, setLoading] = useState(true);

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

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/rental-requests/landlord?size=1000`);
      setRequests(res.data.content || []);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách yêu cầu thuê', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredRequests = requests.filter(req => 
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

  const handleAccept = async (id: number) => {
    try {
      await api.put(`/rental-requests/${id}/status?status=ACCEPTED`);
      showToast('Đã chấp nhận yêu cầu thuê trọ', 'success');
      fetchRequests();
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
      fetchRequests();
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
      fetchRequests();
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
    } catch (err: any) {
      showToast('Không thể tải chi tiết lịch hẹn', 'error');
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };



  if (loading) {
    return <div style={{ color: 'var(--text-muted)' }}>Đang tải yêu cầu thuê phòng...</div>;
  }

  return (
    <div>
      <div className="portal-title-row">
        <h2>Yêu cầu xem & thuê phòng trọ</h2>
      </div>

      {requests.length > 0 && (
        <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
          <input
            type="text"
            placeholder="Tìm theo tên khách, email, phòng..."
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>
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
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Khách thuê</th>
                  <th>Phòng trọ liên quan</th>
                  <th>Lịch hẹn xem phòng</th>
                  <th>Lời nhắn gửi</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {displayedRequests.map(req => (
                  <tr key={req.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {req.tenant.avatar ? (
                          <img 
                            src={req.tenant.avatar.startsWith('http') ? req.tenant.avatar : `${BACKEND_URL}${req.tenant.avatar}`}
                            alt={req.tenant.fullName} 
                            style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }} 
                          />
                        ) : (
                          <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.9rem' }}>
                            {req.tenant.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{req.tenant.fullName}</span>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{req.tenant.email}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{req.tenant.phoneNumber}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Link to={`/rooms/${req.room.id}`} style={{ fontWeight: 600, color: 'var(--text-heading)', textDecoration: 'none' }}>
                        {req.room.roomName}
                      </Link>
                      <div style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 700 }}>
                        {req.room.price.toLocaleString('vi-VN')} đ/tháng
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
                        <span style={{ fontSize: '0.85rem' }}>{req.preferredViewingTime || 'Không yêu cầu'}</span>
                      </div>
                    </td>
                    <td style={{ maxWidth: '200px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      {req.message || '_'}
                    </td>
                    <td>
                      <StatusBadge status={req.status} type="request" />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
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

                          {req.status === 'PENDING' ? (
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
                          ) : (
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
                ))}
              </tbody>
            </table>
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
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Từ chối yêu cầu thuê phòng</h3>
              <button onClick={() => setRejectModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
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
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ margin: 0, color: 'var(--danger)' }}>Xóa lịch sử hẹn</h3>
              <button onClick={() => setDeleteModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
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

