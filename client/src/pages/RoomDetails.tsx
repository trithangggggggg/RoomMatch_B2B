import { BACKEND_URL } from '../apis/endpoints';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { useChat } from '../store/ChatContext';
import { MapPin, Calendar, ShieldAlert, Star, Phone, User, Send, BadgeCheck, MessageSquare } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import api from '../apis/axiosClient';

const formatIconName = (str: string) => {
  if (!str) return 'Check';
  const pascal = str
    .split(/[-_]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  return pascal;
};

const DynamicIcon: React.FC<{ name: string; size?: number; className?: string; style?: React.CSSProperties }> = ({ name, size = 16, className = '', style }) => {
  const IconComponent = (LucideIcons as any)[formatIconName(name)] || LucideIcons.Check;
  return <IconComponent size={size} className={className} style={style} />;
};
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix leaflet marker icon issue in React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

interface RoomImage {
  id: number;
  imageUrl: string;
  isCover: boolean;
}

interface Amenity {
  id: number;
  amenityName: string;
  amenityIcon: string;
}

interface Room {
  id: number;
  landlordId: number;
  landlordName: string;
  landlordAvatar?: string;
  landlordPhone: string;
  landlordVerified: boolean;
  roomName: string;
  address: string;
  area: number;
  price: number;
  description: string;
  status: string;
  amenities: Amenity[];
  images: RoomImage[];
  ratingAverage: number;
  ratingCount: number;
  latitude?: number;
  longitude?: number;
  roomType?: string;
  maxCapacity?: number;
  floorNumber?: number;
  depositAmount?: number;
  electricityPrice?: number;
  waterPrice?: number;
  internetPrice?: number;
  cleaningFee?: number;
  parkingFee?: number;
  createdAt: string;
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
  const { id } = useParams<{ id: string }>();
  const { user, showToast } = useAuth();
  const { startConversationWith } = useChat();
  const navigate = useNavigate();

  const [room, setRoom] = useState<Room | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [loading, setLoading] = useState(true);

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
  const [hasRented, setHasRented] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [eligibleContractId, setEligibleContractId] = useState<number | null>(null);

  const fetchRoomDetails = async () => {
    try {
      const roomRes = await api.get(`/rooms/${id}`);
      setRoom(roomRes.data);

      const formatUrl = (url: string) => {
        if (!url) return '';
        const secureUrl = url.startsWith('http://') ? url.replace('http://', 'https://') : url;
        return secureUrl.startsWith('http') ? secureUrl : `${BACKEND_URL}${secureUrl}`;
      };

      const coverImg = roomRes.data.images?.find((img: RoomImage) => img.isCover) || roomRes.data.images?.[0];
      if (coverImg) {
        setActiveImage(formatUrl(coverImg.imageUrl));
      }

      const reviewsRes = await api.get(`/reviews/room/${id}`);
      setReviews(reviewsRes.data);

      // Kiểm tra quyền đánh giá
      if (user && user.role === 'TENANT') {
        // Kiểm tra xem có hợp đồng nào kết thúc hoặc hết hạn cho phòng này và chưa được đánh giá không
        const contractsRes = await api.get('/v1/contracts/tenant?size=100');
        const eligibleContract = contractsRes.data.content?.find(
          (c: any) => c.roomId === Number(id) &&
            (c.status === 'TERMINATED' || c.status === 'EXPIRED') &&
            !c.reviewed
        );
        setHasRented(!!eligibleContract);
        setHasReviewed(!eligibleContract);
        setEligibleContractId(eligibleContract ? eligibleContract.id : null);
      }

    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể tải chi tiết phòng', 'error');
      navigate('/rooms');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoomDetails();
  }, [id, user]);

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
      showToast('Gửi yêu cầu thuê phòng thành công!', 'success');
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
      // Tải lại chi tiết
      fetchRoomDetails();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Đánh giá thất bại', 'error');
    } finally {
      setReviewLoading(false);
    }
  };

  const formatPrice = (p: number) => {
    if (p >= 1000000) {
      return (p / 1000000).toFixed(1).replace('.0', '') + ' triệu/tháng';
    }
    return p.toLocaleString('vi-VN') + ' đ/tháng';
  };

  if (loading) {
    return (
      <div className="container">
        <div className="breadcrumb">
          <Link to="/">Trang chủ</Link>
          <span className="separator">/</span>
          <Link to="/rooms">Phòng trọ</Link>
          <span className="separator">/</span>
          <span className="current">Đang tải...</span>
        </div>
        <div className="detail-layout" style={{ marginTop: '1rem' }}>
          <div className="detail-main">
            <div className="skeleton-card" style={{ height: '460px' }}>
              <div className="skeleton-img" style={{ height: '100%' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="skeleton-line short" style={{ height: '24px' }} />
              <div className="skeleton-line medium" style={{ height: '32px' }} />
              <div className="skeleton-line full" />
              <div className="skeleton-line full" />
            </div>
          </div>
          <div>
            <div className="skeleton-card" style={{ padding: '1.5rem' }}>
              <div className="skeleton-line full" style={{ height: '44px', marginBottom: '0.75rem' }} />
              <div className="skeleton-line full" style={{ height: '44px' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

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

      <div className="detail-layout">
        {/* Main detail content */}
        <main className="detail-main">
          {/* Gallery card */}
          <div className="gallery-container">
            {activeImage ? (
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
                const imgUrl = img.imageUrl.startsWith('http://') 
                  ? img.imageUrl.replace('http://', 'https://') 
                  : (img.imageUrl.startsWith('http') ? img.imageUrl : `${BACKEND_URL}${img.imageUrl}`);
                return (
                  <img
                    key={img.id}
                    src={imgUrl}
                    className={`gallery-thumb ${activeImage === imgUrl ? 'active' : ''}`}
                    alt="Thumbnail"
                    onClick={() => setActiveImage(imgUrl)}
                  />
                );
              })}
            </div>
          )}

          {/* Room headers */}
          <div className="detail-header">
            <div className="detail-price-row">
              <span className="detail-price">{formatPrice(room.price)}</span>
              <span className={`detail-badge-status ${room.status === 'DISPLAYING' ? 'badge-displaying' : 'badge-rented'}`}>
                {room.status === 'DISPLAYING' ? 'Đang trống' : 'Đã cho thuê'}
              </span>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, textAlign: 'left', margin: '0.375rem 0' }}>{room.roomName}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              <MapPin size={15} /> {room.address}
            </div>
            <div className="detail-info-bar" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <span>📐 Diện tích: {room.area} m²</span>
              {room.maxCapacity && <span>👥 Sức chứa: {room.maxCapacity} người</span>}
              {room.roomType && <span>🏠 Loại phòng: {room.roomType}</span>}
              {room.floorNumber && <span>🏢 Tầng: {room.floorNumber}</span>}
              {room.ratingCount > 0 && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--warning)' }}>
                  <Star size={15} fill="var(--warning)" /> Đánh giá: {room.ratingAverage.toFixed(1)} ({room.ratingCount} lượt)
                </span>
              )}
            </div>
          </div>

          {/* Costs */}
          <div style={{ marginTop: '2rem', marginBottom: '2rem', padding: '1.5rem', backgroundColor: 'var(--bg-app)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text-heading)' }}>Thông tin Chi phí</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Tiền cọc</span>
                <span style={{ fontWeight: 600 }}>{room.depositAmount ? `${room.depositAmount.toLocaleString('vi-VN')} đ` : 'Chưa cập nhật'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Giá điện</span>
                <span style={{ fontWeight: 600 }}>{room.electricityPrice ? `${room.electricityPrice.toLocaleString('vi-VN')} đ/kWh` : 'Theo giá nhà nước'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Giá nước</span>
                <span style={{ fontWeight: 600 }}>{room.waterPrice ? `${room.waterPrice.toLocaleString('vi-VN')} đ/m³` : 'Chưa cập nhật'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Internet</span>
                <span style={{ fontWeight: 600 }}>{room.internetPrice ? `${room.internetPrice.toLocaleString('vi-VN')} đ/tháng` : 'Miễn phí'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Phí vệ sinh/dịch vụ</span>
                <span style={{ fontWeight: 600 }}>{room.cleaningFee ? `${room.cleaningFee.toLocaleString('vi-VN')} đ/tháng` : 'Không có'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Gửi xe</span>
                <span style={{ fontWeight: 600 }}>{room.parkingFee ? `${room.parkingFee.toLocaleString('vi-VN')} đ/tháng` : 'Miễn phí'}</span>
              </div>
            </div>
          </div>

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
                <MapContainer
                  center={[room.latitude, room.longitude]}
                  zoom={15}
                  style={{ height: '100%', width: '100%', zIndex: 1 }}
                >
                  <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <Marker position={[room.latitude, room.longitude]}>
                    <Popup>
                      <strong>{room.roomName}</strong><br />
                      {room.address}
                    </Popup>
                  </Marker>
                </MapContainer>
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
            {hasRented && !hasReviewed && (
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

            {reviews.length === 0 ? (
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
                              src={rev.tenant.avatar.startsWith('http') ? rev.tenant.avatar : `${BACKEND_URL}${rev.tenant.avatar}`}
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
                        showToast('Phòng này đã được thuê', 'warning');
                        return;
                      }
                      setBookingModalOpen(true);
                    }}
                    className="btn btn-primary"
                    style={{ width: '100%', marginBottom: '0.625rem' }}
                    disabled={room.status !== 'DISPLAYING'}
                  >
                    <Calendar size={16} /> Đặt lịch hẹn / Thuê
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
                        src={room.landlordAvatar.startsWith('http') ? room.landlordAvatar : `${BACKEND_URL}${room.landlordAvatar}`}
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
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                  <a href={`tel:${room.landlordPhone}`} className="btn btn-outline" style={{ flex: 1, justifyContent: 'center' }}>
                    <Phone size={16} /> Gọi
                  </a>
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

      {/* RENT REQUEST MODAL */}
      {bookingModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Gửi Yêu Cầu Xem / Thuê Phòng</h3>
              <button onClick={() => setBookingModalOpen(false)} className="modal-close-btn">✕</button>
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
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Báo Cáo Vi Phạm Tin Đăng</h3>
              <button onClick={() => setReportModalOpen(false)} className="modal-close-btn">✕</button>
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
