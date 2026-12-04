import { BACKEND_URL } from '../apis/endpoints';
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, DollarSign, Home as HomeIcon, ArrowRight, Shield, Clock, Star } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import api from '../apis/axiosClient';
import { RoomImageSlider } from '../components/RoomImageSlider';

interface Room {
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  description: string;
  images: Array<{ id: number; imageUrl: string; isCover: boolean }>;
  ratingAverage: number;
  ratingCount: number;
  landlordId: number;
  landlordName: string;
  landlordAvatar?: string;
  landlordVerified: boolean;
  createdAt: string;
}

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const [latestRooms, setLatestRooms] = useState<Room[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [areaMax, setAreaMax] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Infinite scroll states
  const [fetchTrigger, setFetchTrigger] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextPageRef = React.useRef(0);
  
  const observer = React.useRef<IntersectionObserver | null>(null);
  const lastRoomElementRef = React.useCallback((node: HTMLDivElement | null) => {
    if (loading || loadingMore) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        setFetchTrigger(prev => prev + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, loadingMore]);

  useEffect(() => {
    const fetchLatestRooms = async () => {
      if (latestRooms.length === 0) setLoading(true);
      else setLoadingMore(true);

      try {
        const pageToFetch = nextPageRef.current;
        const res = await api.get(`/rooms?page=${pageToFetch}&size=5`);
        const newRooms = res.data.content || [];
        
        setLatestRooms(prev => {
          if (prev.length === 0 && pageToFetch === 0) return newRooms;
          return [...prev, ...newRooms];
        });
        
        if (res.data.last) {
          nextPageRef.current = 0;
        } else {
          nextPageRef.current = pageToFetch + 1;
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    };
    
    // Initial fetch or triggered by observer
    if (fetchTrigger >= 0) {
      fetchLatestRooms();
    }
  }, [fetchTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let query = `?search=${encodeURIComponent(searchQuery)}`;
    if (priceMax) query += `&priceMax=${priceMax}`;
    if (areaMax) query += `&areaMax=${areaMax}`;
    navigate(`/rooms${query}`);
  };

  const formatPrice = (p: number) => {
    if (p >= 1000000) {
      return (p / 1000000).toFixed(1).replace('.0', '') + ' triệu/tháng';
    }
    return p.toLocaleString('vi-VN') + ' đ/tháng';
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content animate-fadeInUp">
          <h1 className="hero-title">
            Tìm Kiếm Phòng Trọ <span className="accent">Hoàn Hảo</span> Cho Bạn
          </h1>
          <p className="hero-subtitle">
            RoomMatch kết nối trực tiếp chủ trọ và người thuê trọ. Dễ dàng tìm phòng trống, 
            quản lý lịch hẹn và ký kết hợp đồng nhanh chóng.
          </p>
        </div>

        {/* Search Filter Card */}
        <form onSubmit={handleSearchSubmit} className="search-card animate-fadeInUp">
          <div className="search-field">
            <label htmlFor="search-loc">Khu vực / Tên phòng</label>
            <div className="input-with-icon">
              <MapPin size={16} className="input-icon" />
              <input
                type="text"
                id="search-loc"
                className="input-control"
                placeholder="Nhập địa chỉ, quận huyện..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="search-field">
            <label htmlFor="search-price">Giá tối đa</label>
            <div className="input-with-icon">
              <DollarSign size={16} className="input-icon" />
              <select
                id="search-price"
                className="input-control"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
              >
                <option value="">Tất cả giá</option>
                <option value="1500000">Dưới 1.5 triệu</option>
                <option value="3000000">Dưới 3 triệu</option>
                <option value="5000000">Dưới 5 triệu</option>
                <option value="10000000">Dưới 10 triệu</option>
              </select>
            </div>
          </div>

          <div className="search-field">
            <label htmlFor="search-area">Diện tích tối thiểu</label>
            <div className="input-with-icon">
              <HomeIcon size={16} className="input-icon" />
              <select
                id="search-area"
                className="input-control"
                value={areaMax}
                onChange={(e) => setAreaMax(e.target.value)}
              >
                <option value="">Tất cả diện tích</option>
                <option value="15">Từ 15 m²</option>
                <option value="25">Từ 25 m²</option>
                <option value="35">Từ 35 m²</option>
                <option value="50">Từ 50 m²</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ height: '44px', width: '100%', alignSelf: 'end' }}>
            <Search size={18} /> Tìm kiếm
          </button>
        </form>
      </section>

      {/* Quick Stats Grid */}
      <section className="container" style={{ paddingBottom: '3rem', paddingTop: '3rem' }}>
        <div className="stats-showcase">
          <div className="stat-showcase-item">
            <div className="stat-showcase-number" style={{ color: 'var(--primary)' }}>10K+</div>
            <div className="stat-showcase-label">Phòng trọ tin cậy</div>
          </div>
          <div className="stat-showcase-item">
            <div className="stat-showcase-number" style={{ color: 'var(--success)' }}>5K+</div>
            <div className="stat-showcase-label">Chủ trọ đã xác thực</div>
          </div>
          <div className="stat-showcase-item">
            <div className="stat-showcase-number" style={{ color: 'var(--info)' }}>20K+</div>
            <div className="stat-showcase-label">Lượt đặt lịch thành công</div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="container steps-section">
        <div style={{ textAlign: 'center' }}>
          <h2>Cách Thức Hoạt Động</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.375rem' }}>Ba bước đơn giản để tìm phòng trọ phù hợp</p>
        </div>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-number">
              <Search size={22} />
            </div>
            <h3>Tìm kiếm</h3>
            <p>Lọc phòng trọ theo khu vực, giá cả, diện tích và tiện ích mong muốn của bạn.</p>
          </div>
          <div className="step-card">
            <div className="step-number">
              <Clock size={22} />
            </div>
            <h3>Đặt lịch hẹn</h3>
            <p>Gửi yêu cầu xem phòng trực tiếp với chủ trọ, chọn thời gian phù hợp nhất.</p>
          </div>
          <div className="step-card">
            <div className="step-number">
              <Shield size={22} />
            </div>
            <h3>Thuê an tâm</h3>
            <p>Xác nhận thuê phòng qua hệ thống. Đánh giá & phản hồi minh bạch, tin cậy.</p>
          </div>
        </div>
      </section>

      {/* Latest Room Listings */}
      <section style={{ backgroundColor: 'var(--bg-card)', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)', padding: '4rem 0' }}>
        <div className="container" style={{ paddingTop: 0, paddingBottom: 0, maxWidth: '800px' }}>
          <div className="section-header-row">
            <div style={{ textAlign: 'left' }}>
              <h2>Bảng tin Phòng Trọ</h2>
              <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem', fontSize: '0.9rem' }}>Khám phá các tin đăng mới nhất đã được kiểm duyệt</p>
            </div>
            <Link to="/rooms" className="btn btn-outline btn-sm">
              Xem tất cả <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="feed-column">
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-img" style={{ height: '300px' }} />
                  <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    <div className="skeleton-line short" />
                    <div className="skeleton-line medium" />
                    <div className="skeleton-line full" />
                  </div>
                </div>
              ))}
            </div>
          ) : latestRooms.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🏠</div>
              <h3>Chưa có tin đăng</h3>
              <p>Chưa có tin đăng phòng trọ nào trên hệ thống.</p>
            </div>
          ) : (
            <div className="feed-column">
              {latestRooms.map((room, index) => {
                const isLastElement = index === latestRooms.length - 1;
                return (
                  <div 
                    key={`${room.id}-${index}`} 
                    className="feed-post animate-fadeInUp"
                    ref={isLastElement ? lastRoomElementRef : null}
                  >
                    {/* Header */}
                    <div className="feed-post-header">
                      <div className="feed-post-avatar">
                      {room.landlordAvatar ? (
                        <img 
                          src={room.landlordAvatar.startsWith('http') ? room.landlordAvatar : `${BACKEND_URL}${room.landlordAvatar}`}
                          alt={room.landlordName} 
                          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} 
                        />
                      ) : (
                        room.landlordName ? room.landlordName.charAt(0).toUpperCase() : 'U'
                      )}
                      </div>
                      <div className="feed-post-meta">
                        <div className="feed-post-author">
                          {room.landlordName}
                          {room.landlordVerified && (
                            <span title="Người đã được hệ thống kiểm duyệt" style={{ display: 'inline-flex', cursor: 'help' }}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--primary)" xmlns="http://www.w3.org/2000/svg" style={{ marginLeft: '4px' }}>
                                <path d="M12 2C6.5 2 2 6.5 2 12C2 17.5 6.5 22 12 22C17.5 22 22 17.5 22 12C22 6.5 17.5 2 12 2ZM10.5 16.5L6 12L7.4 10.6L10.5 13.7L16.6 7.6L18 9L10.5 16.5Z" fill="var(--primary)"/>
                              </svg>
                            </span>
                          )}
                        </div>
                        <div className="feed-post-time">
                          {new Date(room.createdAt).toLocaleDateString('vi-VN', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="feed-post-body">
                      <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                        <Link to={`/rooms/${room.id}`} style={{ color: 'var(--text-heading)' }}>{room.roomName}</Link>
                      </h3>
                      <p style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {room.description}
                      </p>
                    </div>

                    {/* Media */}
                    <Link to={`/rooms/${room.id}`} className="feed-post-media" style={{ display: 'block' }}>
                      <RoomImageSlider images={room.images} />
                    </Link>

                    {/* Info Box */}
                    <div className="feed-post-info-box">
                      <div className="feed-post-price-area">
                        <span className="feed-post-price">{formatPrice(room.price)}</span>
                        <span className="feed-post-address"><MapPin size={14} /> {room.address}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-heading)', fontSize: '1rem' }}>{room.area} m²</div>
                        {room.ratingCount > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--warning)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                            <Star size={13} fill="var(--warning)" /> {room.ratingAverage.toFixed(1)} ({room.ratingCount} đánh giá)
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Chưa đánh giá</div>
                        )}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="feed-post-actions">
                      <button className="feed-action-btn" onClick={() => window.location.href=`/rooms/${room.id}`}>
                        <svg className="feed-post-action-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                        </svg>
                        Lưu phòng
                      </button>
                      <button className="feed-action-btn" onClick={() => window.location.href=`/rooms/${room.id}`}>
                        <svg className="feed-post-action-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                        Bình luận
                      </button>
                      <button className="feed-action-btn" onClick={() => {
                        navigator.clipboard.writeText(window.location.origin + `/rooms/${room.id}`);
                        showToast('Đã copy link bài đăng!', 'success');
                      }}>
                        <svg className="feed-post-action-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                          <polyline points="16 6 12 2 8 6"></polyline>
                          <line x1="12" y1="2" x2="12" y2="15"></line>
                        </svg>
                        Chia sẻ
                      </button>
                    </div>
                  </div>
                );
              })}
              
              {loadingMore && (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>
                  <div className="spinner-border" style={{ width: '1.5rem', height: '1.5rem', borderWidth: '0.2em' }}></div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="container" style={{ padding: '4rem 1.5rem' }}>
        <div className="cta-banner">
          <h2>Bạn Có Phòng Trọ Muốn Cho Thuê?</h2>
          <p>
            Đăng tin ngay hôm nay để tiếp cận hàng ngàn khách thuê trọ tiềm năng. 
            Hỗ trợ quản lý hóa đơn, hợp đồng thông minh.
          </p>
          <Link to="/register?role=landlord" className="btn btn-lg" style={{ backgroundColor: 'white', color: 'var(--primary)', fontWeight: 700 }}>
            Đăng ký làm Chủ trọ <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
};
