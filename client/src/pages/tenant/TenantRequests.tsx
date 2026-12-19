import { HoldActions, HoldSummary, type HoldInfo } from '../../components/modals/HoldActions';
import { FormDialog } from '../../components/modals/FormDialog';
import { ReportHistory } from './ReportHistory';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { roomPoster } from '../../apis/roomMedia';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { Calendar, ChevronLeft, ChevronRight, X, Phone, Mail, Eye, Trash2, Info, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { ViewingRequestDetailModal } from '../../components/modals/ViewingRequestDetailModal';
import { ViewingFeedbackModal, feedbackLabels, type ViewingFeedback } from '../../components/modals/ViewingFeedbackModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

interface Request extends HoldInfo {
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
  adminBankAccountName?: string;
  adminBankAccountNumber?: string;
  adminBankName?: string;
  adminBankId?: string;
  tenant?: { fullName: string };
  postViewingFeedback?: ViewingFeedback;
  landlordCancelledAt?: string;
}

export const TenantRequests: React.FC = () => {
  const [params] = useSearchParams();
  return params.get('tab') === 'reports' ? <ReportHistory /> : <ViewingRequests />;
};

function ViewingRequests() {
  const { showToast } = useAuth();
  const { startConversationWith } = useChat();

  const removeDiacritics = (str: string) =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

  const [showPayDepositModal, setShowPayDepositModal] = useState(false);
  const [paymentId, setPaymentId] = useState<number>();
  const [now, setNow] = useState(Date.now);
  const [depositStep, setDepositStep] = useState(1);
  const [confirmingDeposit, setConfirmingDeposit] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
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
  const [feedbackRequest, setFeedbackRequest] = useState<Request | null>(null);

  const handleConfirmDeposit = async (requestId: number) => {
    try {
      setConfirmingDeposit(true);
      await api.put(`/rental-requests/${requestId}/tenant-confirm-deposit`);
      showToast("Đã báo chuyển khoản. Vui lòng chờ Sàn đối soát.", "success");
      setShowPayDepositModal(false);
      void refetch();
    } catch {
      const latest = await refetch();
      const status = latest.data?.content.find(r => r.id === requestId)?.status;
      if (status === 'DEPOSIT_CONFIRMED' || status === 'DEPOSIT_SUBMITTED') {
        setShowPayDepositModal(false);
        showToast(status === 'DEPOSIT_CONFIRMED' ? 'Sàn đã nhận cọc.' : 'Sàn đang đối soát.', 'success');
      } else {
        showToast('Chưa xác nhận được giao dịch. Nếu đã chuyển, giữ biên lai và không chuyển thêm.', 'error');
      }
    } finally {
      setConfirmingDeposit(false);
    }
  };

  const { data, isPending: loading, refetch } = usePortalQuery<PortalPage<Request>>('requests', `/rental-requests/my-requests?size=1000`);
  const requests = data?.content ?? [];
  const selectedRequest = requests.find(r => r.id === paymentId && r.status === 'ACCEPTED');
  const checkingPayment = showPayDepositModal && !!selectedRequest;
  useEffect(() => {
    if (!checkingPayment) return;
    void refetch();
    const timer = window.setInterval(() => { void refetch(); }, 15000);
    return () => window.clearInterval(timer);
  }, [checkingPayment, refetch]);

  const canPay = (r: Request) => !r.holdStage || (r.holdStage === 'PAYMENT_DUE' &&
    !!r.stageDeadline && Date.parse(r.stageDeadline) > now && !!r.viewingDeposit);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), checkingPayment ? 1000 : 15000);
    return () => window.clearInterval(timer);
  }, [checkingPayment]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery]);

  const filteredRequests = requests.filter(req => {
    const matchesTab = activeTab === 'ALL' || req.status === activeTab;
    const matchesSearch = !searchQuery ||
      req.room?.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.room?.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (req.landlordName ?? req.room.landlord?.fullName)?.toLowerCase().includes(searchQuery.toLowerCase());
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


  const formatViewingTime = (timeStr: string) => {
    if (!timeStr) return 'Không yêu cầu';
    try {
      const date = new Date(timeStr);
      return format(date, 'dd/MM/yyyy HH:mm', { locale: vi });
    } catch {
      return timeStr;
    }
  };





  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div className="tenant-requests animate-fadeIn">
      <div className="portal-title-row">
        <h2>Lịch hẹn xem phòng</h2>
        <Link to="?tab=reports" className="btn btn-outline">Báo cáo của tôi</Link>
      </div>
      <p style={{ fontSize: '0.88rem', marginBottom: '1rem', lineHeight: 1.5 }}>
        Xem miễn phí hoặc đặt ngay từ tin đăng. Chỉ chuyển cọc khi chủ trọ đã duyệt giữ phòng.{' '}
        <Link to="/tenant/profile?help=policy&chapter=lich-hen">Cách giữ phòng và hoàn cọc</Link>
      </p>
      {feedbackRequest && (
        <ViewingFeedbackModal free={feedbackRequest.status === 'ACCEPTED'} id={feedbackRequest.id} roomName={feedbackRequest.room.roomName}
          onClose={() => setFeedbackRequest(null)}
          onSent={() => { setFeedbackRequest(null); void refetch(); }} />
      )}

      {requests.length > 0 && (
        <div className="mobile-tabs-filter" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'PENDING', label: 'Đang chờ' },
              { id: 'ACCEPTED', label: 'Đã duyệt' },
              { id: 'DEPOSIT_CONFIRMED', label: 'Đã xác nhận cọc' },
              { id: 'REJECTED', label: 'Bị từ chối' },
              { id: 'CANCELLED', label: 'Đã hủy' }
            ].map(tab => (
              <button
                key={tab.id}
                className={`btn ${activeTab === tab.id ? 'btn-primary' : 'btn-outline'}`}
                style={{ borderRadius: '20px', padding: '0.45rem 1.1rem', fontSize: '0.85rem' }}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', width: 'min(100%, 300px)' }}>
            <input
              type="text"
              placeholder="Tìm theo tên phòng, chủ trọ..."
              className="input-control"
              style={{ paddingLeft: '2.5rem' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={18} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>
        </div>
      )}

      {requests.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📅</div>
          <h3>Chưa có lịch hẹn xem phòng</h3>
          <p>Bạn chưa đặt lịch hẹn xem phòng nào. Khám phá ngay các phòng trọ phù hợp với bạn.</p>
          <Link to="/rooms" className="btn btn-primary">Tìm kiếm phòng trọ ngay</Link>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="empty-state" style={{ padding: '4rem 2rem' }}>
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có yêu cầu thuê nào phù hợp với bộ lọc hoặc từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Phòng trọ</th>
                  <th>Giá thuê</th>
                  <th>Lịch hẹn xem</th>
                  <th>Liên hệ & Phản hồi</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {displayedRequests.map(req => (
                  <tr key={req.id}>
                    <td data-mobile="title">
                      <div className="room-cell-wrap">
                        {req.room.coverImageUrl ? (
                          <img
                            className="room-cell-thumb"
                            src={new URL(roomPoster(req.room.coverImageUrl), new URL(api.defaults.baseURL!, window.location.href)).href}
                            alt={req.room.roomName}
                            loading="lazy"
                          />
                        ) : (
                          <div className="room-cell-thumb room-cell-thumb--placeholder">🏠</div>
                        )}
                        <div className="room-cell-text">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-light)', padding: '1px 6px', borderRadius: '6px', flexShrink: 0 }}>
                              LH{req.id}
                            </span>
                            <Link to={`/rooms/${req.room.id}`} className="room-cell-title" style={{ textDecoration: 'none' }} title={req.room.roomName}>
                              {req.room.roomName}
                            </Link>
                          </div>
                          <span className="room-cell-detail" title={req.room.address}>{req.room.address}</span>
                        </div>
                      </div>
                    </td>
                    <td data-label="Giá thuê" className="table-cell-nowrap">
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {req.room.price.toLocaleString('vi-VN')} đ/tháng
                      </div>
                      <HoldSummary item={req} />
                    </td>
                    <td data-label="Lịch hẹn" className="table-cell-nowrap">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600, color: 'var(--text-heading)' }}>
                        <Calendar size={14} style={{ color: 'var(--primary)' }} />
                        <span>{req.holdStage && !req.viewingAt ? 'Đặt trực tiếp' : formatViewingTime(req.preferredViewingTime)}</span>
                      </div>
                      <div className="table-subtext">Gửi: {new Date(req.createdAt).toLocaleDateString('vi-VN')}</div>
                    </td>
                    <td data-mobile="wide" data-label="Liên hệ và phản hồi" style={{ minWidth: '210px', maxWidth: '270px', fontSize: '0.83rem' }}>
                      {req.status === 'REJECTED' && req.rejectReason ? (
                        <span style={{ color: 'var(--danger)' }}>Lý do: {req.rejectReason}</span>
                      ) : (req.holdStage && ['ACCEPTED','DEPOSIT_SUBMITTED'].includes(req.status)) || req.status === 'DEPOSIT_CONFIRMED' || req.status === 'DISBURSED' ? (
                        <div>
                          <div style={{ color: 'var(--success)', fontWeight: 600, marginBottom: '3px' }}>
                            {req.landlordCancelledAt ? 'Chủ trọ đã hủy lịch, chờ hoàn cọc' :
                              req.status === 'DEPOSIT_CONFIRMED' && req.postViewingFeedback === 'MISMATCH_OR_UNAVAILABLE' ? 'Đã đề nghị hoàn cọc · Chờ xét duyệt' :
                        req.postViewingFeedback && req.holdStage === 'VIEWING' ? 'Đã gửi phản hồi' :
                            req.postViewingFeedback ? feedbackLabels[req.postViewingFeedback] : 'Đã mở khóa liên hệ'}
                          </div>
                          <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{req.landlordName}</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', marginTop: '2px' }}>
                            {req.landlordPhone && (
                              <a href={`tel:${req.landlordPhone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>
                                <Phone size={12} /> {req.landlordPhone}
                              </a>
                            )}
                            {req.landlordEmail && (
                              <a href={`mailto:${req.landlordEmail}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.78rem' }}>
                                <Mail size={12} /> {req.landlordEmail}
                              </a>
                            )}
                          </div>
                        </div>
                      ) : req.status === 'ACCEPTED' ? (
                        <span style={{ color: 'var(--text-main)' }}>Lịch cũ áp dụng điều kiện cọc xem phòng trước đây.</span>
                      ) : req.status === 'DEPOSIT_SUBMITTED' ? (
                        <span style={{ color: 'var(--text-main)' }}>Đang chờ Admin xác nhận cọc.</span>
                      ) : req.status === 'REFUNDED' ? (
                        <span style={{ color: 'var(--text-main)' }}>Đã hoàn cọc.</span>
                      ) : req.status === 'CANCELLED' ? (
                        <span style={{ color: 'var(--text-muted)' }}>Bạn đã hủy yêu cầu này</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Đang đợi phản hồi từ chủ trọ...</span>
                      )}
                    </td>
                    <td data-mobile="state" className="table-cell-nowrap">
                      <StatusBadge status={req.status} type="request" />
                    </td>
                    <td data-mobile="actions" style={{ textAlign: 'right' }}>
                      <div className="table-action-group" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleViewDetail(req.id)}
                          title="Xem chi tiết lịch hẹn"
                        >
                          <Info size={13} /> Chi tiết
                        </button>

                        {req.status === 'PENDING' && (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                            onClick={() => handleOpenCancelModal(req.id)}
                          >
                            <X size={13} /> Hủy
                          </button>
                        )}

                        {req.status === 'DEPOSIT_CONFIRMED' && !req.landlordCancelledAt && !req.postViewingFeedback && (
                          <button className="btn btn-primary btn-sm" onClick={() => setFeedbackRequest(req)}>
                            Phản hồi sau xem
                          </button>
                        )}

                        <HoldActions item={req} role="TENANT" now={now} refresh={refetch} report={() => setFeedbackRequest(req)} />
                      {req.status === 'ACCEPTED' && req.holdStage === 'PAYMENT_DUE' && !canPay(req) && <small>Mã hết hạn. Không chuyển thêm.</small>}
                      {req.status === 'ACCEPTED' && canPay(req) && (
                          <>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setNow(Date.now());
                              setPaymentId(req.id);
                                setDepositStep(1);
                                setShowPayDepositModal(true);
                              }}
                            >
                              Đặt cọc giữ phòng
                            </button>
                            <Link to={`/rooms/${req.room.id}`} className="btn btn-outline btn-sm">
                              <Eye size={13} /> Phòng
                            </Link>
                          </>
                        )}

                        {!req.depositAmount && !req.postViewingFeedback && ['CANCELLED', 'REJECTED'].includes(req.status) && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleOpenDeleteModal(req.id)}
                            title="Xóa lịch hẹn cũ"
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        )}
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

      {cancelModalOpen && <FormDialog title="Hủy yêu cầu thuê phòng" size="small" danger
        context={'Lịch hẹn #' + selectedRequestId} busy={actionLoading} submitLabel="Xác nhận hủy"
        onClose={() => setCancelModalOpen(false)} onSubmit={handleCancelRequest}>
        <p>Bạn có chắc muốn hủy yêu cầu thuê phòng này?</p>
      </FormDialog>}

      {deleteModalOpen && <FormDialog title="Xóa lịch sử hẹn" size="small" danger
        context={'Lịch hẹn #' + selectedRequestId} busy={actionLoading} submitLabel="Xác nhận xóa"
        onClose={() => setDeleteModalOpen(false)} onSubmit={handleDeleteRequest}>
        <p>Lịch hẹn sẽ bị xóa khỏi danh sách. Bạn không thể hoàn tác thao tác này.</p>
      </FormDialog>}

      {/* Detail Modal */}
      <ViewingRequestDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        loading={detailLoading}
        requestDetail={requestDetail}
        userRole="TENANT"
        onStartChat={(partnerId, roomId) => startConversationWith(partnerId, roomId)}
      />

      {showPayDepositModal && selectedRequest && canPay(selectedRequest) && (
        <div className="modal-overlay" onClick={() => setShowPayDepositModal(false)}>
          <div className="modal-content" role="dialog" aria-modal="true" aria-label="Đặt cọc giữ phòng" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px', maxHeight: '90dvh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3>Đặt cọc giữ phòng {depositStep === 2 ? '— Quét mã QR' : ''}</h3>
              <button type="button" className="close-btn" aria-label="Đóng" onClick={() => setShowPayDepositModal(false)}><X size={16} /></button>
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

              <HoldSummary item={selectedRequest} />
              {selectedRequest.holdStage && <small>Chuyển đúng số tiền và mã lịch trước hạn. Cọc được trừ vào cọc hợp đồng ở kỳ đầu. Nếu đã chuyển, đừng chuyển lần nữa.</small>}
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
                        src={`https://img.vietqr.io/image/${(selectedRequest.adminBankId || 'vcb').toLowerCase()}-${selectedRequest.adminBankAccountNumber}-compact.png?amount=${selectedRequest.viewingDeposit ?? 50000}&addInfo=${encodeURIComponent(`COCGIUPHONG LH${selectedRequest.id}${selectedRequest.tenant?.fullName ? ` ${removeDiacritics(selectedRequest.tenant.fullName).toUpperCase()}` : ''}`)}&accountName=${encodeURIComponent(selectedRequest.adminBankAccountName || '')}`}
                        alt="VietQR Admin Code"
                        style={{ width: '220px', height: '220px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'white', padding: '8px' }}
                      />
                    ) : (
                      <div style={{ padding: '1rem', color: '#ef4444', fontSize: '0.9rem', textAlign: 'center' }}>
                        Hệ thống chưa cấu hình tài khoản ngân hàng Admin. Vui lòng liên hệ quản trị viên.
                      </div>
                    )}
                    <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                      Cọc giữ phòng: <strong style={{ color: 'var(--primary)' }}>{(selectedRequest.viewingDeposit ?? 50000).toLocaleString('vi-VN')} đ</strong>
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

