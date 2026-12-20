import { ReviewModal } from '../components/review/ReviewModal';
import { FormDialog } from '../components/modals/FormDialog';
import { ReportRoomDialog } from '../components/modals/ReportRoomDialog';
import { roomTypeLabels } from '../types/roomType';
import { TrustBadge } from '../components/Reputation';
import { roomMediaUrl } from '../apis/roomMedia';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { useChat } from '../store/ChatContext';
import { MapPin, Calendar, ShieldAlert, Star, Phone, User, BadgeCheck, MessageSquare } from 'lucide-react';
import { AmenityIcon as DynamicIcon } from '../utils/amenityIcons';
import api from '../apis/axiosClient';
import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { roomDetailOptions } from '../apis/roomDetail';
import { queryKeys } from '../apis/queryClient';
import { RoomDetailsSkeleton } from '../components/skeleton/RoomDetailsSkeleton';
import { SkeletonBox } from '../components/skeleton/SkeletonBox';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import type { LocationProps } from '../components/RoomLocationMap';
import { TenantCostEstimator } from '../components/room/TenantCostEstimator';
import { RoomMediaGallery } from '../components/room/RoomMediaGallery';

const RoomLocationMap = lazy(() => import('../components/RoomLocationMap'));

function DeferredMap(props: LocationProps) {
  const { targetRef, isIntersecting } = useIntersectionObserver({ rootMargin: '200px', once: true });
  const placeholder = <SkeletonBox height={350} />;
  return (
    <div ref={targetRef} style={{ height: 350 }}>
      {isIntersecting
        ? <Suspense fallback={placeholder}><RoomLocationMap {...props} /></Suspense>
        : placeholder}
    </div>
  );
}

interface Review {
  id: number;
  tenant: {
    fullName: string;
    avatar?: string;
  };
  rating: number;
  comment: string;
  replyContent?: string;
  createdAt: string;
  repliedAt?: string;
}

export const RoomDetails: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user, showToast } = useAuth();
  const { startConversationWith } = useChat();
  const navigate = useNavigate();

  const roomQuery = useQuery(roomDetailOptions(id, user?.id));
  const room = roomQuery.data;
  const reviewsQuery = useQuery({
    queryKey: queryKeys.roomReviews(id),
    queryFn: () => api.get<Review[]>(`/reviews/room/${id}`).then(r => r.data),
  });
  const reviews = reviewsQuery.data ?? [];
  const { data: contracts } = useQuery({
    queryKey: ['portal', 'contracts', user?.id, 'review'],
    enabled: user?.role === 'TENANT',
    queryFn: async ({ signal }) => {
      type Contract = { id: number; roomId: number; status: string; reviewed: boolean };
      return (await api.get<{ content: Contract[] }>('/v1/contracts/tenant?size=100', { signal })).data.content;
    },
  });
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (reviewsQuery.data && /^review-\d+$/.test(anchor))
      document.getElementById(anchor)?.scrollIntoView({ block: 'center' });
  }, [reviewsQuery.data, room]);
  const eligibleContractId = user?.role === 'TENANT' && contracts?.find(c =>
    c.roomId === Number(id) && ['TERMINATED', 'EXPIRED'].includes(c.status) && !c.reviewed
  )?.id;

  // Modal Đặt phòng
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [directHold, setDirectHold] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [viewingTime, setViewingTime] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // Modal Báo cáo
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Form Đánh giá
  const [reviewOpen, setReviewOpen] = useState(false);
  useEffect(() => {
    if (roomQuery.isError && !room) {
      showToast('Không thể tải chi tiết phòng', 'error');
      navigate('/rooms', { replace: true });
    }
  }, [roomQuery.isError, room, navigate, showToast]);

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Vui lòng đăng nhập để gửi yêu cầu thuê phòng', 'warning');
      navigate('/login');
      return;
    }
    if (user.role !== 'TENANT') {
      showToast('Chỉ tài khoản Người thuê mới gửi được yêu cầu', 'warning');
      return;
    }

    setBookingLoading(true);
    try {
      await api.post(`/rental-requests/${id}`, {
        message: bookingMsg,
        ...(directHold ? { directHold: true } : { preferredViewingTime: viewingTime })
      });
      showToast('Đã gửi yêu cầu. Bạn có thể theo dõi phản hồi trong mục yêu cầu đã gửi.', 'success');
      setBookingModalOpen(false);
      setDirectHold(false);
      setBookingMsg('');
      setViewingTime('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gửi yêu cầu thất bại', 'error');
    } finally {
      setBookingLoading(false);
    }
  };


  const formatPrice = (p: number) => p.toLocaleString('vi-VN') + ' đ/tháng';

  if (roomQuery.isPending) return <RoomDetailsSkeleton />;

  if (!room) return null;

  return (
    <div className="container">
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link>
        <span className="separator">/</span>
        <Link to="/rooms">Phòng trọ</Link>
        <span className="separator">/</span>
        <span className="current">{room.roomName}</span>
      </div>

      <RoomMediaGallery images={room.images ?? []} roomName={room.roomName} />
      <div className="detail-layout">
        {/* Main detail content */}
        <main className="detail-main">
          {/* Room headers */}
          <div className="detail-header">
            <div className="detail-price-row">
              <small>Mã phòng: {room.id}</small>
              <span className={`detail-badge-status ${
                room.status === 'DISPLAYING'
                  ? 'badge-displaying'
                  : room.status === 'RENTED'
                    ? 'badge-rented'
                    : room.status === 'DRAFT'
                      ? 'badge-draft'
                      : 'badge-hidden'
              }`}>
                {room.sampleListing ? 'Phòng mẫu' : room.status === 'DISPLAYING'
                  ? 'Đang trống'
                  : room.status === 'TEMPORARILY_HIDDEN'
                    ? 'Đang tạm ẩn'
                    : room.status === 'DRAFT'
                      ? 'Bản nháp'
                      : room.status === 'INACTIVE'
                        ? 'Ngừng hoạt động'
                        : 'Đã cho thuê'}
              </span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, textAlign: 'left', margin: '0.375rem 0' }}>{room.roomName}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              <MapPin size={15} /> {room.address}
            </div>
            <div className="detail-info-bar" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <div className="detail-metrics">
                <div><small>Giá thuê hàng tháng</small><strong>{formatPrice(room.price)}</strong></div>
                <div><small>Diện tích sử dụng</small><strong>{room.area} m²</strong></div>
                <div><small>Tiền cọc</small><strong>{room.depositAmount == null ? 'Chưa cập nhật' : room.depositAmount.toLocaleString('vi-VN') + ' đ'}</strong></div>
              </div>
              {room.maxCapacity && <span>👥 Sức chứa: {room.maxCapacity} người</span>}
              {room.roomType && <span>🏠 Loại phòng: {roomTypeLabels[room.roomType] ?? 'Loại khác'}</span>}
              {room.floorNumber && <span>🏢 Tầng: {room.floorNumber}</span>}
              {room.ratingCount > 0 && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--warning)' }}>
                  <Star size={15} fill="var(--warning)" /> Đánh giá: {room.ratingAverage.toFixed(1)} ({room.ratingCount} lượt)
                </span>
              )}
            </div>
          </div>

          {/* Costs */}
          <section className="room-costs">
            <h3>Chi tiết tiền thuê và phí phát sinh</h3>
            <div className="cost-list">
              <div><span>Giá thuê</span><strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong></div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Tiền cọc</span>
                <span style={{ fontWeight: 600 }}>{room.depositAmount != null ? `${room.depositAmount.toLocaleString('vi-VN')} đ` : 'Chưa cập nhật'}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Giá điện</span>
                <span style={{ fontWeight: 600 }}>{room.electricityPrice != null ? `${room.electricityPrice.toLocaleString('vi-VN')} đ/kWh` : 'Chưa cập nhật'}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Giá nước</span>
                <span style={{ fontWeight: 600 }}>{room.waterPrice != null ? `${room.waterPrice.toLocaleString('vi-VN')} đ/m³` : 'Chưa cập nhật'}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Internet</span>
                <span style={{ fontWeight: 600 }}>{room.internetPrice != null ? `${room.internetPrice.toLocaleString('vi-VN')} đ/tháng` : 'Chưa cập nhật'}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Phí vệ sinh/dịch vụ</span>
                <span style={{ fontWeight: 600 }}>{room.cleaningFee != null ? `${room.cleaningFee.toLocaleString('vi-VN')} đ/tháng` : 'Chưa cập nhật'}</span>
              </div>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Gửi xe</span>
                <span style={{ fontWeight: 600 }}>{room.parkingFee != null ? `${room.parkingFee.toLocaleString('vi-VN')} đ/tháng` : 'Chưa cập nhật'}</span>
              </div>
            </div>
          </section>

          <TenantCostEstimator
            price={room.price}
            depositAmount={room.depositAmount}
            electricityPrice={room.electricityPrice}
            waterPrice={room.waterPrice}
            internetPrice={room.internetPrice}
            cleaningFee={room.cleaningFee}
            parkingFee={room.parkingFee}
            maxCapacity={room.maxCapacity}
          />

          {/* Description */}
          <div>
            <h3 style={{ marginBottom: '0.625rem' }}>Mô tả chi tiết</h3>
            <p style={{ color: 'var(--text-main)', whiteSpace: 'pre-line', lineHeight: 1.7, fontSize: '0.9rem' }}>
              {room.description || 'Chủ trọ chưa cập nhật mô tả chi tiết cho phòng trọ này.'}
            </p>
          </div>

          {/* Location Map */}
          {room.latitude && room.longitude && (
            <div>
              <h3 style={{ marginBottom: '0.625rem' }}>Vị trí trên bản đồ</h3>
              <div style={{ height: '350px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
                <DeferredMap key={id} latitude={room.latitude} longitude={room.longitude}
                  roomName={room.roomName} address={room.address} approximate={false} />
              </div>
            </div>
          )}

          {/* Amenities */}
          <div>
            <h3 style={{ marginBottom: '0.625rem' }}>Tiện ích đi kèm</h3>
            {room.amenities.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Không có tiện ích nào đặc biệt.</p>
            ) : (
              <div className="detail-amenities-grid">
                {room.amenities.map(am => (
                  <div key={am.id} className="detail-amenity-card">
                    <DynamicIcon name={am.amenityIcon || 'check'} size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span>{am.amenityName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reviews List */}
          <div className="reviews-section">
            <h3 style={{ marginBottom: '1.25rem' }}>
              Đánh giá từ người thuê ({reviews.length})
            </h3>

            {/* Review Input for Rented Tenant */}
            {eligibleContractId && (
              <>
                <button className="btn btn-primary" onClick={() => setReviewOpen(true)}>
                  <Star size={16}/> Viết đánh giá
                </button>
                <ReviewModal open={reviewOpen} roomId={room.id} contractId={eligibleContractId}
                  onClose={() => setReviewOpen(false)}/>
              </>
            )}

            {reviewsQuery.isPending ? <SkeletonBox height={96} /> :
              reviewsQuery.isError && !reviewsQuery.data ? <button onClick={() => reviewsQuery.refetch()}>Thử tải lại đánh giá</button> :
              reviews.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem' }}>
                <p>Chưa có đánh giá nào cho phòng trọ này.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {reviews.map(rev => (
                  <div key={rev.id} id={`review-${rev.id}`} className="review-card">
                    <div className="review-header">
                      <div className="review-user">
                        <div className="review-avatar">
                          {rev.tenant?.avatar ? (
                            <img
                              src={roomMediaUrl(rev.tenant.avatar)}
                              alt={rev.tenant.fullName}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                            />
                          ) : (
                            rev.tenant?.fullName?.substring(0, 1).toUpperCase() || 'U'
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-heading)', fontSize: '0.9rem' }}>{rev.tenant.fullName}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', color: 'var(--warning)', gap: '1px' }}>
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} size={14} fill="var(--warning)" />
                        ))}
                      </div>
                    </div>

                    <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.6, marginTop: '0.25rem' }}>{rev.comment}</p>

                    {/* Landlord reply */}
                    {rev.replyContent && (
                      <div className="review-reply">
                        <div style={{ fontWeight: 600, color: 'var(--text-heading)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.82rem' }}>
                          <span>Chủ trọ phản hồi</span>
                          {rev.repliedAt && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                              ({new Date(rev.repliedAt).toLocaleDateString('vi-VN')})
                            </span>
                          )}
                        </div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.6 }}>{rev.replyContent}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* Sidebar cards */}
        <aside className="detail-sidebar">
          {room.sampleListing ? (
            <div className="sidebar-card">
              <h3>Phòng minh họa</h3>
              <p>Phòng này dùng để thử tìm kiếm và xem bản đồ. Không nhận lịch xem, giữ phòng hay đặt cọc.</p>
              <Link className="btn btn-outline" to="/rooms">Xem phòng khác</Link>
            </div>
          ) : user?.id === room.landlordId ? (
            <div className="sidebar-card">
              <h3>Quản lý tin đăng</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem', lineHeight: 1.5 }}>
                Đây là phòng trọ do bạn đăng tải. Bạn có thể chỉnh sửa thông tin hoặc xem thống kê.
              </p>
              <button
                onClick={() => navigate(`/landlord/rooms/edit/${room.id}`)}
                className="btn btn-primary"
                style={{ width: '100%' }}
              >
                Chỉnh sửa thông tin
              </button>
            </div>
          ) : (
            <>
              {/* Booking card - Only for guests or tenants */}
              {(!user || user.role === 'TENANT') && (
                <div className="sidebar-card">
                  <h3>Bạn quan tâm đến phòng này?</h3>
                  <button
                    onClick={() => {
                      if (room.status !== 'DISPLAYING') {
                        const msg = room.status === 'TEMPORARILY_HIDDEN'
                          ? 'Phòng này hiện đang tạm ẩn'
                          : room.status === 'DRAFT'
                            ? 'Tin này chưa được chủ trọ đăng công khai'
                            : 'Phòng này đã được thuê';
                        showToast(msg, 'warning');
                        return;
                      }
                      setBookingModalOpen(true);
                    }}
                    className="btn btn-primary"
                    style={{ width: '100%', marginBottom: '0.625rem' }}
                    disabled={room.status !== 'DISPLAYING'}
                  >
                    <Calendar size={16} /> Hẹn xem miễn phí
                  </button>
                  <button className="btn btn-outline" style={{ width: '100%', marginBottom: '0.625rem', color: 'var(--primary)' }}
                    disabled={room.status !== 'DISPLAYING'} onClick={() => { setDirectHold(true); setBookingModalOpen(true); }}>
                    Đặt giữ phòng ngay
                  </button>
                  <button
                    onClick={() => user ? setReportModalOpen(true) : navigate('/login')}
                    className="btn btn-outline"
                    style={{ width: '100%' }}
                  >
                    <ShieldAlert size={16} /> Báo cáo vi phạm
                  </button>
                </div>
              )}

              {/* Contact landlord card */}
              <div className="sidebar-card">
                <div className="landlord-card-header">
                  <div className="landlord-avatar-placeholder" style={{ overflow: 'hidden' }}>
                    {room.landlordAvatar ? (
                      <img
                        src={roomMediaUrl(room.landlordAvatar)}
                        alt={room.landlordName}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                      />
                    ) : (
                      <User size={20} />
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Chủ phòng trọ</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-heading)', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      {room.landlordName}
                      {room.landlordVerified && (
                        <span title="Người đã được hệ thống kiểm duyệt" style={{ display: 'inline-flex', cursor: 'help' }}>
                          <BadgeCheck size={16} color="var(--primary-color)" />
                        </span>
                      )}
                    </span>
                    <TrustBadge score={room.landlordReputationScore} />
                  </div>
                </div>

                {!room.landlordContactUnlocked && (
                  <small style={{ display: 'block', marginTop: 12, color: 'var(--text-muted)' }}>
                    Xem miễn phí. Số điện thoại và địa chỉ hiện khi chủ trọ duyệt lịch.
                  </small>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
                  {room.landlordContactUnlocked && room.landlordPhone && (
                    <a href={`tel:${room.landlordPhone}`} className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }}>
                      <Phone size={16} /> {room.landlordPhone}
                    </a>
                  )}
                  {user && (
                    <button
                      onClick={() => startConversationWith(room.landlordId, room.id)}
                      className="btn btn-primary"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      <MessageSquare size={16} /> Nhắn tin
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {!room.sampleListing && (!user || user.role === 'TENANT') && (
        <div className="mobile-viewing-bar">
          <button className="btn btn-outline" style={{ flex: 1 }} disabled={room.status !== 'DISPLAYING'}
            onClick={() => { setDirectHold(true); setBookingModalOpen(true); }}>Đặt ngay</button>
          <button className="btn btn-primary" style={{ flex: 1 }} disabled={room.status !== 'DISPLAYING'} onClick={() => setBookingModalOpen(true)}>
            {room.status === 'DISPLAYING' ? 'Hẹn xem phòng' : 'Phòng chưa khả dụng'}
          </button>
        </div>
      )}

      {/* RENT REQUEST MODAL */}
      {!room.sampleListing && bookingModalOpen && (
        <FormDialog title={directHold ? 'Đặt giữ phòng ngay' : 'Hẹn xem phòng'} context={room.roomName} onSubmit={handleBookingSubmit}
          busy={bookingLoading} disabled={!directHold && !viewingTime} submitLabel={directHold ? 'Yêu cầu giữ phòng' : 'Gửi yêu cầu'}
          onClose={() => { setDirectHold(false); setBookingModalOpen(false); setBookingMsg(''); setViewingTime(''); }}>
                {directHold ? <>
                <p>Giá thuê <strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong>. Bạn có thể bỏ qua buổi xem. Gửi yêu cầu chưa giữ chỗ và chưa mất phí.</p>
                <p>Chủ trọ có 24 giờ để duyệt. Sau khi duyệt, bạn có 30 phút để cọc qua Trozi. Kiểm tra vị trí, giá, chi phí và điều kiện hoàn trước khi chuyển.</p>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setDirectHold(false)}>Tôi muốn xem miễn phí trước</button>
              </> : <div className="form-group">
                  <p>Xem phòng miễn phí. Bạn có thể xin giữ phòng sau buổi xem.</p>
              <label htmlFor="viewing-time">Thời gian xem (giờ Việt Nam)</label>
                  <input
                    type="datetime-local"
                    id="viewing-time"
                    className="input-control"
                    value={viewingTime}
                    onChange={(e) => setViewingTime(e.target.value)}
                    disabled={bookingLoading}
                    required
                  />
                </div>}

                <div className="form-group">
                  <label htmlFor="booking-msg">Lời nhắn gửi chủ nhà</label>
                  <textarea
                    id="booking-msg" maxLength={1000}
                    rows={4}
                    className="input-control"
                    placeholder="Giới thiệu bản thân, thời gian muốn dọn vào ở..."
                    value={bookingMsg}
                    onChange={(e) => setBookingMsg(e.target.value)}
                    disabled={bookingLoading}
                  />
                </div>
        </FormDialog>
      )}

      {/* REPORT MODAL */}
      {reportModalOpen && <ReportRoomDialog room={room} onClose={() => setReportModalOpen(false)} />}
    </div>
  );
};
