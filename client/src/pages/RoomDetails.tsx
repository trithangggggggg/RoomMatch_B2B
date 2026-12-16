import { roomTypeLabels } from '../types/roomType';
import { TrustBadge } from '../components/Reputation';
import { roomMediaUrl, isRoomVideo, roomPoster } from '../apis/roomMedia';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { useChat } from '../store/ChatContext';
import { MapPin, Calendar, ShieldAlert, Star, Phone, User, Send, BadgeCheck, MessageSquare, X } from 'lucide-react';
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
  const eligibleContractId = user?.role === 'TENANT' && contracts?.find(c =>
    c.roomId === Number(id) && ['TERMINATED', 'EXPIRED'].includes(c.status) && !c.reviewed
  )?.id;
  const [selection, setSelection] = useState<{ id: string; url: string }>();
  const cover = room?.images?.find(img => img.isCover) ?? room?.images?.[0];
  const activeImage = selection?.id === id ? selection.url : cover ? roomMediaUrl(cover.imageUrl) : '';

  // Modal Đặt phòng
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [viewingTime, setViewingTime] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // Modal Báo cáo
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  // Form Đánh giá
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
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
        preferredViewingTime: viewingTime
      });
      showToast('Đã gửi yêu cầu. Bạn có thể theo dõi phản hồi trong mục yêu cầu đã gửi.', 'success');
      setBookingModalOpen(false);
      setBookingMsg('');
      setViewingTime('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gửi yêu cầu thất bại', 'error');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Vui lòng đăng nhập để gửi báo cáo', 'warning');
      navigate('/login');
      return;
    }

    setReportLoading(true);
    try {
      await api.post(`/reports/room/${id}?reason=${encodeURIComponent(reportReason)}`);
      showToast('Báo cáo vi phạm thành công! Admin sẽ duyệt báo cáo của bạn.', 'success');
      setReportModalOpen(false);
      setReportReason('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gửi báo cáo thất bại', 'error');
    } finally {
      setReportLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewLoading(true);
    try {
      await api.post(`/reviews/room/${id}`, {
        contractId: eligibleContractId,
        rating: newRating,
        comment: newComment
      });
      showToast('Gửi đánh giá thành công!', 'success');
      setNewComment('');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Đánh giá thất bại', 'error');
    } finally {
      setReviewLoading(false);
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

      <section className="room-gallery" aria-label="Hình ảnh phòng">
          <div className="gallery-container">
            {isRoomVideo(activeImage) ? <video key={activeImage} src={activeImage} className="detail-gallery-main" controls playsInline preload="metadata" /> : activeImage ? (
              <img src={activeImage} className="detail-gallery-main" alt={room.roomName} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem' }}>
                Không có hình ảnh phòng trọ
              </div>
            )}
          </div>
          {room.images.length > 1 && (
            <div className="detail-gallery-thumb-container">
              {room.images.map(img => {
                const imgUrl = roomMediaUrl(img.imageUrl);
                return (
                  <button key={img.id} type="button" className={`gallery-thumb media-thumb ${activeImage === imgUrl ? 'active' : ''}`}
                    aria-label={`Xem ${isRoomVideo(imgUrl) ? 'video' : 'ảnh'} ${img.id}`} aria-pressed={activeImage === imgUrl}
                    onClick={() => setSelection({ id, url: imgUrl })}>
                    <img src={roomPoster(imgUrl)} alt="" />
                    {isRoomVideo(imgUrl) && <span aria-hidden="true">▶ Video</span>}
                  </button>
                );
              })}
            </div>
          )}

      </section>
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
                {room.status === 'DISPLAYING'
                  ? 'Đang trống'
                  : room.status === 'TEMPORARILY_HIDDEN'
                    ? 'Đang tạm ẩn'
                    : room.status === 'DRAFT'
                      ? 'Chờ duyệt'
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
              <h3 style={{ marginBottom: '0.625rem' }}>{room.landlordContactUnlocked ? 'Vị trí trên bản đồ' : 'Khu vực phòng trọ (bán kính 800 m)'}</h3>
              <div style={{ height: '350px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
                <DeferredMap key={id} latitude={room.latitude} longitude={room.longitude}
                  roomName={room.roomName} address={room.address} approximate={!room.landlordContactUnlocked} />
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
              <form onSubmit={handleReviewSubmit} style={{
                backgroundColor: 'var(--bg-app)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.5rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Viết đánh giá của bạn</h4>

                <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '1rem' }}>
                  <label style={{ margin: 0, fontSize: '0.85rem' }}>Số sao:</label>
                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setNewRating(star)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: star <= newRating ? 'var(--warning)' : 'var(--text-muted)', padding: '2px', transition: 'transform 150ms ease' }}
                      >
                        <Star size={22} fill={star <= newRating ? 'var(--warning)' : 'none'} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="comment">Nhận xét của bạn</label>
                  <textarea
                    id="comment"
                    rows={3}
                    className="input-control"
                    placeholder="Chia sẻ trải nghiệm thuê phòng của bạn..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-sm" disabled={reviewLoading}>
                  <Send size={14} /> {reviewLoading ? 'Đang gửi...' : 'Gửi đánh giá'}
                </button>
              </form>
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
                  <div key={rev.id} className="review-card">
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
          {user?.id === room.landlordId ? (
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
                            ? 'Phòng này đang chờ duyệt'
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
                    <Calendar size={16} /> Gửi yêu cầu xem / thuê phòng
                  </button>
                  <button
                    onClick={() => setReportModalOpen(true)}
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
                    Đặt cọc xem phòng 50.000 đ để mở khóa SĐT &amp; địa chỉ chi tiết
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

      {(!user || user.role === 'TENANT') && (
        <div className="mobile-viewing-bar">
          <strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong>
          <button className="btn btn-primary" disabled={room.status !== 'DISPLAYING'} onClick={() => setBookingModalOpen(true)}>
            {room.status === 'DISPLAYING' ? 'Hẹn xem phòng' : 'Phòng chưa khả dụng'}
          </button>
        </div>
      )}

      {/* RENT REQUEST MODAL */}
      {bookingModalOpen && (
        <div className="modal-overlay" onClick={() => setBookingModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Gửi Yêu Cầu Xem / Thuê Phòng</h3>
              <button type="button" onClick={() => setBookingModalOpen(false)} className="close-btn" aria-label="Đóng"><X size={16} /></button>
            </div>

            <form onSubmit={handleBookingSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="viewing-time">Thời gian mong muốn xem phòng</label>
                  <input
                    type="datetime-local"
                    id="viewing-time"
                    className="input-control"
                    value={viewingTime}
                    onChange={(e) => setViewingTime(e.target.value)}
                    disabled={bookingLoading}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="booking-msg">Lời nhắn gửi chủ nhà</label>
                  <textarea
                    id="booking-msg"
                    rows={4}
                    className="input-control"
                    placeholder="Giới thiệu bản thân, thời gian muốn dọn vào ở..."
                    value={bookingMsg}
                    onChange={(e) => setBookingMsg(e.target.value)}
                    disabled={bookingLoading}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setBookingModalOpen(false)} disabled={bookingLoading}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={bookingLoading}>
                  {bookingLoading ? 'Đang gửi...' : 'Gửi yêu cầu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPORT MODAL */}
      {reportModalOpen && (
        <div className="modal-overlay" onClick={() => setReportModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Báo Cáo Vi Phạm Tin Đăng</h3>
              <button type="button" onClick={() => setReportModalOpen(false)} className="close-btn" aria-label="Đóng"><X size={16} /></button>
            </div>

            <form onSubmit={handleReportSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="report-reason">Lý do báo cáo vi phạm</label>
                  <textarea
                    id="report-reason"
                    rows={5}
                    className="input-control"
                    placeholder="Mô tả chi tiết vi phạm (ví dụ: thông tin giả mạo, phòng đã cho thuê từ lâu, giá cả không đúng, chủ trọ lừa đảo...)"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    disabled={reportLoading}
                    required
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setReportModalOpen(false)} disabled={reportLoading}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-danger btn-sm" disabled={reportLoading}>
                  {reportLoading ? 'Đang gửi...' : 'Gửi báo cáo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
