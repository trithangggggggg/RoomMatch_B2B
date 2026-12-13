import { roomPoster } from '../../apis/roomMedia';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Calendar, ChevronLeft, ChevronRight, X, Phone, Mail, Eye, Trash2, Info, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { ViewingRequestDetailModal } from '../../components/modals/ViewingRequestDetailModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

interface Request {
  id: number;
  room: {
    id: number;
    roomName: string;
    coverImageUrl?: string;
    price: number;
    address: string;
    area?: number;
    floorNumber?: number;
    roomNumber?: string;
    landlord?: {
      id: number;
      fullName: string;
      phoneNumber?: string;
      email?: string;
    };
  };
  message: string;
  preferredViewingTime: string;
  status: string;
  rejectReason?: string;
  createdAt: string;
  landlordName?: string;
  landlordPhone?: string;
  landlordEmail?: string;
}

export const TenantRequests: React.FC = () => {
  const { showToast } = useAuth();
  const { startConversationWith } = useChat();

  const removeDiacritics = (str: string) =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

  const [showPayDepositModal, setShowPayDepositModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [depositStep, setDepositStep] = useState(1);
  const [confirmingDeposit, setConfirmingDeposit] = useState(false);

  const [requests, setRequests] = useState<Request[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');

  // Modal hủy yêu cầu
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal xóa yêu cầu
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Modal xem chi tiết
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [requestDetail, setRequestDetail] = useState<Request | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const handleConfirmDeposit = async (requestId: number) => {
    try {
      setConfirmingDeposit(true);
      await api.put(`/rental-requests/${requestId}/tenant-confirm-deposit`);
      showToast("Báo cáo chuyển khoản cọc giữ phòng thành công! Vui lòng chờ Admin phê duyệt.", "success");
      setShowPayDepositModal(false);
      fetchRequests();
    } catch (err: any) {
      showToast(err.response?.data?.message || "Báo cáo chuyển khoản thất bại", "error");
    } finally {
      setConfirmingDeposit(false);
    }
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/rental-requests/my-requests?size=1000`);
      setRequests(res.data.content || []);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải lịch sử yêu cầu', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

  const filteredRequests = requests.filter(req => {
    const matchesTab = activeTab === 'ALL' || req.status === activeTab;
    const matchesSearch = !searchQuery ||
      req.room?.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.room?.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.landlordName?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const totalPages = Math.ceil(filteredRequests.length / ITEMS_PER_PAGE);
  const displayedRequests = filteredRequests.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleOpenCancelModal = (id: number) => {
    setSelectedRequestId(id);
    setCancelModalOpen(true);
  };

  const handleCancelRequest = async () => {
    if (!selectedRequestId) return;

    setActionLoading(true);
    try {
      await api.put(`/rental-requests/${selectedRequestId}/cancel`);
      showToast('Đã hủy yêu cầu thuê phòng', 'success');
      setCancelModalOpen(false);
      fetchRequests();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể hủy yêu cầu', 'error');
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


  const formatViewingTime = (timeStr: string) => {
    if (!timeStr) return 'Không yêu cầu';
    try {
      const date = new Date(timeStr);
      return format(date, 'dd/MM/yyyy HH:mm', { locale: vi });
    } catch (e) {
      return timeStr;
    }
  };





  if (loading) {
    return <div style={{ color: 'var(--text-muted)' }}>Đang tải lịch sử yêu cầu...</div>;
  }

  return (
    <div className="tenant-requests">
      <div className="portal-title-row">
        <div><h2>Yêu cầu xem &amp; thuê phòng đã gửi</h2><p>Theo dõi phản hồi từ chủ trọ và thao tác tiếp theo cho từng phòng.</p></div>
      </div>


      {requests.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Bạn chưa đặt lịch hẹn xem phòng nào. <Link to="/rooms">Tìm kiếm phòng trọ ngay.</Link>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="empty-state" style={{ padding: '4rem 2rem' }}>
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có yêu cầu thuê nào phù hợp với bộ lọc hoặc từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <>
          <div className="request-list">
                {displayedRequests.map(req => (
                  <article className="request-card" key={req.id}>
                    {req.room.coverImageUrl && <img className="request-photo" src={new URL(roomPoster(req.room.coverImageUrl), new URL(api.defaults.baseURL!, window.location.href)).href} alt={req.room.roomName} />}
                    <div data-label="Phòng trọ">
                      <Link to={`/rooms/${req.room.id}`} style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                        {req.room.roomName}
                      </Link>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{req.room.address}</div>
                    </div>
                    <div data-label="Giá phòng" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {(req.room.price).toLocaleString('vi-VN')} đ
                    </div>
                    <div data-label="Lịch hẹn">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
                        <span>{formatViewingTime(req.preferredViewingTime)}</span>
                      </div>
                    </div>
                    <div data-label="Trạng thái">
                      <StatusBadge status={req.status} type="request" />
                    </div>
                    <div data-label="Phản hồi" style={{ maxWidth: '240px', fontSize: '0.85rem' }}>
                      {req.status === 'REJECTED' && req.rejectReason ? (
                        <span style={{ color: 'var(--danger)' }}>Lý do: {req.rejectReason}</span>
                      ) : req.status === 'ACCEPTED' ? (
                        <div>
                          <div style={{ color: 'var(--success)', fontWeight: 600, marginBottom: '0.5rem' }}>
                            Chủ trọ đã duyệt! Liên hệ:
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <div style={{ fontWeight: 500 }}>{req.landlordName}</div>
                            {req.landlordPhone && (
                              <a href={`tel:${req.landlordPhone}`} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)', textDecoration: 'none' }}>
                                <Phone size={14} /> {req.landlordPhone}
                              </a>
                            )}
                            {req.landlordEmail && (
                              <a href={`mailto:${req.landlordEmail}`} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', textDecoration: 'none' }}>
                                <Mail size={14} /> {req.landlordEmail}
                              </a>
                            )}
                          </div>
                        </div>
                      ) : req.status === 'CANCELLED' ? (
                        <span style={{ color: 'var(--text-muted)' }}>Bạn đã hủy yêu cầu này</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Đang đợi phản hồi từ chủ trọ...</span>
                      )}
                    </div>
                    <div data-label="Thao tác">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {new Date(req.createdAt).toLocaleDateString('vi-VN')}
                        </span>

                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                            onClick={() => handleViewDetail(req.id)}
                            title="Xem chi tiết lịch hẹn"
                          >
                            <Info size={12} style={{ marginRight: '0.25rem' }} /> Chi tiết
                          </button>

                          {req.status === 'PENDING' && (
                            <button
                              className="btn btn-outline btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: 'var(--danger)', borderColor: 'var(--danger)' }}
                              onClick={() => handleOpenCancelModal(req.id)}
                            >
                              <X size={12} style={{ marginRight: '0.25rem' }} /> Hủy
                            </button>
                          )}

                          {req.status !== 'PENDING' && (
                            <button
                              className="btn btn-danger btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                              onClick={() => handleOpenDeleteModal(req.id)}
                              title="Xóa lịch hẹn cũ"
                            >
                              <Trash2 size={12} style={{ marginRight: '0.25rem' }} /> Xóa
                            </button>
                          )}
                        </div>

                        {req.status === 'ACCEPTED' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            <Link
                              to={`/rooms/${req.room.id}`}
                              className="btn btn-primary btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', marginTop: '0.25rem' }}
                            >
                              <Eye size={12} style={{ marginRight: '0.25rem' }} /> Tới phòng trọ
                            </Link>
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', marginTop: '0.25rem', backgroundColor: '#10b981', borderColor: '#10b981' }}
                              onClick={() => {
                                setSelectedRequest(req);
                                setDepositStep(1);
                                setShowPayDepositModal(true);
                              }}
                            >
                              Đặt cọc giữ phòng
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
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

      {/* Cancel Confirmation Modal */}
      <details className="request-filters"><summary>Lọc yêu cầu</summary>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PENDING', label: 'Đang chờ' },
            { id: 'ACCEPTED', label: 'Đã duyệt' },
            { id: 'REJECTED', label: 'Bị từ chối' },
            { id: 'CANCELLED', label: 'Đã hủy' }
          ].map(tab => (
            <button
              key={tab.id}
              className={`btn ${activeTab === tab.id ? 'btn-primary' : 'btn-outline'}`}
              style={{ borderRadius: '20px', padding: '0.5rem 1.25rem' }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', width: '300px' }}>
          <input
            type="text"
            placeholder="Tìm theo tên phòng, chủ trọ..."
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>
      </div>

      </details>
      {cancelModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Hủy yêu cầu thuê phòng</h3>
              <button onClick={() => setCancelModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
            </div>

            <div className="modal-body">
              <p>Bạn có chắc chắn muốn hủy yêu cầu thuê phòng này không?</p>
            </div>

            <div className="modal-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setCancelModalOpen(false)} disabled={actionLoading}>
                Quay lại
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleCancelRequest} disabled={actionLoading}>
                {actionLoading ? 'Đang xử lý...' : 'Xác nhận hủy'}
              </button>
            </div>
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
        userRole="TENANT"
        onStartChat={(partnerId, roomId) => startConversationWith(partnerId, roomId)}
      />

      {showPayDepositModal && selectedRequest && (
        <div className="modal-overlay" onClick={() => setShowPayDepositModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Đặt cọc giữ phòng {depositStep === 2 ? '— Quét mã QR' : ''}</h3>
              <button className="close-btn" onClick={() => setShowPayDepositModal(false)}>&times;</button>
            </div>

            {/* Step indicator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{
                width: '28px', height: '28px', borderRadius: '50%',
                backgroundColor: 'var(--primary)', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.8rem', fontWeight: 600
              }}>1</div>
              <span style={{ fontSize: '0.85rem', fontWeight: depositStep === 1 ? 600 : 400, color: depositStep === 1 ? 'var(--text-heading)' : 'var(--text-muted)' }}>Thông tin</span>
              <div style={{ flex: 1, height: '2px', backgroundColor: depositStep === 2 ? 'var(--primary)' : 'var(--border-color)', transition: 'background-color 0.3s ease' }} />
              <div style={{
                width: '28px', height: '28px', borderRadius: '50%',
                backgroundColor: depositStep === 2 ? 'var(--primary)' : 'var(--border-color)',
                color: depositStep === 2 ? 'white' : 'var(--text-muted)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.8rem', fontWeight: 600, transition: 'all 0.3s ease'
              }}>2</div>
              <span style={{ fontSize: '0.85rem', fontWeight: depositStep === 2 ? 600 : 400, color: depositStep === 2 ? 'var(--text-heading)' : 'var(--text-muted)' }}>Thanh toán</span>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

              {/* ===== STEP 1: Thông tin phòng + ngân hàng ===== */}
              {depositStep === 1 && (
                <>
                  <div style={{ backgroundColor: 'var(--bg-muted)', padding: '1rem', borderRadius: '12px', fontSize: '0.95rem' }}>
                    <p style={{ margin: '0 0 0.5rem 0' }}>Phòng trọ: <strong>{selectedRequest.room.roomName}</strong></p>
                    <p style={{ margin: '0 0 0.5rem 0' }}>Giá thuê: <strong>{selectedRequest.room.price?.toLocaleString('vi-VN')} đ/tháng</strong></p>
                    <p style={{ margin: 0, padding: '0.5rem', backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      🔒 Cọc giữ phòng cần thanh toán: <strong style={{ color: 'var(--primary)', fontSize: '1.1rem' }}>{selectedRequest.viewingDeposit?.toLocaleString('vi-VN')} đ</strong>
                    </p>
                  </div>

                  <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-muted)',
                  }}>
                    <h4 style={{ margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🏦 Thông tin chuyển khoản Admin
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.9rem' }}>
                      <div><span style={{ color: 'var(--text-muted)' }}>Ngân hàng:</span> <strong>{selectedRequest.adminBankName || 'Chưa cấu hình'}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Số tài khoản:</span> <strong style={{ color: 'var(--primary)', letterSpacing: '1px' }}>{(selectedRequest.adminBankAccountNumber && selectedRequest.adminBankAccountNumber !== 'dummy_bank_account') ? selectedRequest.adminBankAccountNumber : 'Chưa cấu hình (liên hệ Admin)'}</strong></div>
                      <div><span style={{ color: 'var(--text-muted)' }}>Chủ tài khoản:</span> <strong>{selectedRequest.adminBankAccountName || 'Chưa cấu hình'}</strong></div>
                      <div style={{ marginTop: '0.5rem', padding: '0.5rem', backgroundColor: 'var(--bg-card)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        💡 Nội dung chuyển khoản: <strong style={{ color: 'var(--text-heading)' }}>{`COCGIUPHONG LH${selectedRequest.id}${selectedRequest.tenant?.fullName ? ` ${removeDiacritics(selectedRequest.tenant.fullName).toUpperCase()}` : ''}`}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                    <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowPayDepositModal(false)}>Hủy</button>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 2, backgroundColor: '#10b981', borderColor: '#10b981' }}
                      disabled={!selectedRequest.adminBankAccountNumber || selectedRequest.adminBankAccountNumber === 'dummy_bank_account'}
                      onClick={() => setDepositStep(2)}
                    >
                      Tiếp tục thanh toán →
                    </button>
                  </div>
                </>
              )}

              {/* ===== STEP 2: QR Code + Xác nhận ===== */}
              {depositStep === 2 && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1rem', backgroundColor: 'var(--bg-muted)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', fontWeight: 500, textAlign: 'center' }}>
                      Mở App Ngân hàng quét mã VietQR để thanh toán nhanh
                    </div>
                    {selectedRequest.adminBankAccountNumber && selectedRequest.adminBankAccountNumber !== 'dummy_bank_account' ? (
                      <img
                        src={`https://img.vietqr.io/image/${(selectedRequest.adminBankId || 'vcb').toLowerCase()}-${selectedRequest.adminBankAccountNumber}-compact.png?amount=${selectedRequest.viewingDeposit ?? 500000}&addInfo=${encodeURIComponent(`COCGIUPHONG LH${selectedRequest.id}${selectedRequest.tenant?.fullName ? ` ${removeDiacritics(selectedRequest.tenant.fullName).toUpperCase()}` : ''}`)}&accountName=${encodeURIComponent(selectedRequest.adminBankAccountName || '')}`}
                        alt="VietQR Admin Code"
                        style={{ width: '220px', height: '220px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'white', padding: '8px' }}
                      />
                    ) : (
                      <div style={{ padding: '1rem', color: '#ef4444', fontSize: '0.9rem', textAlign: 'center' }}>
                        Hệ thống chưa cấu hình tài khoản ngân hàng Admin. Vui lòng liên hệ quản trị viên.
                      </div>
                    )}
                    <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                      Cọc giữ phòng: <strong style={{ color: 'var(--primary)' }}>{(selectedRequest.viewingDeposit ?? 500000).toLocaleString('vi-VN')} đ</strong>
                    </div>
                  </div>

                  <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-muted)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    💡 Nội dung CK: <strong style={{ color: 'var(--text-heading)' }}>{`COCGIUPHONG LH${selectedRequest.id}${selectedRequest.tenant?.fullName ? ` ${removeDiacritics(selectedRequest.tenant.fullName).toUpperCase()}` : ''}`}</strong>
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                    <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDepositStep(1)}>← Quay lại</button>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 2, backgroundColor: '#10b981', borderColor: '#10b981' }}
                      disabled={confirmingDeposit}
                      onClick={() => handleConfirmDeposit(selectedRequest.id)}
                    >
                      {confirmingDeposit ? 'Đang gửi...' : '✓ Tôi đã chuyển khoản'}
                    </button>
                  </div>
                </>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
};

