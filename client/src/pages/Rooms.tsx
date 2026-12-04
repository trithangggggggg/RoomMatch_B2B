import { BACKEND_URL } from '../apis/endpoints';
import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { MapPin, Heart, Star, Map, List } from 'lucide-react';
import api from '../apis/axiosClient';
import { RoomMapDisplay } from '../components/RoomMapDisplay';
import { RoomImageSlider } from '../components/RoomImageSlider';

interface Amenity {
  id: number;
  amenityName: string;
  amenityIcon: string;
}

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
  latitude: number;
  longitude: number;
  createdAt: string;
}

export const Rooms: React.FC = () => {
  const { user, showToast } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Trạng thái bộ lọc
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [priceMin, setPriceMin] = useState(searchParams.get('priceMin') || '');
  const [priceMax, setPriceMax] = useState(searchParams.get('priceMax') || '');
  const [areaMin, setAreaMin] = useState(searchParams.get('areaMin') || '');
  const [areaMax, setAreaMax] = useState(searchParams.get('areaMax') || '');
  const [selectedAmenities, setSelectedAmenities] = useState<Set<number>>(new Set());

  // Map state
  const [isMapView, setIsMapView] = useState(false);
  const [radius, setRadius] = useState(searchParams.get('radius') || '5');
  const [centerLat, setCenterLat] = useState(21.0285);
  const [centerLng, setCenterLng] = useState(105.8542);

  // Trạng thái dữ liệu
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(false);
  
  // Looping infinite scroll states
  const [fetchTrigger, setFetchTrigger] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextPageRef = React.useRef(0);

  const observer = React.useRef<IntersectionObserver | null>(null);
  const lastRoomElementRef = React.useCallback((node: HTMLDivElement | null) => {
    if (loading || loadingMore || isMapView) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        setFetchTrigger(prev => prev + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, loadingMore, isMapView]);

  // Tải danh mục tiện ích ban đầu
  useEffect(() => {
    const fetchAmenities = async () => {
      try {
        const res = await api.get('/amenities');
        setAllAmenities(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchAmenities();
  }, []);

  // Tải phòng yêu thích nếu đã đăng nhập
  const fetchFavorites = async () => {
    if (!user || user.role !== 'TENANT') return;
    try {
      const res = await api.get('/favorites');
      const favIds = new Set<number>(res.data.map((r: any) => r.id));
      setFavorites(favIds);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, [user]);

  // Tải danh sách phòng
  const fetchRooms = async () => {
    if (rooms.length === 0) setLoading(true);
    else setLoadingMore(true);
    try {
      const pageToFetch = nextPageRef.current;
      let query = `/rooms?page=${pageToFetch}&size=9`;
      
      const searchVal = searchParams.get('search');
      const priceMinVal = searchParams.get('priceMin');
      const priceMaxVal = searchParams.get('priceMax');
      const areaMinVal = searchParams.get('areaMin');
      const areaMaxVal = searchParams.get('areaMax');
      const amenitiesVal = searchParams.get('amenityIds');

      if (searchVal) query += `&search=${encodeURIComponent(searchVal)}`;
      if (priceMinVal) query += `&priceMin=${priceMinVal}`;
      if (priceMaxVal) query += `&priceMax=${priceMaxVal}`;
      if (areaMinVal) query += `&areaMin=${areaMinVal}`;
      if (areaMaxVal) query += `&areaMax=${areaMaxVal}`;
      if (amenitiesVal) query += `&amenityIds=${amenitiesVal}`;
      
      if (isMapView) {
        query += `&lat=${centerLat}&lng=${centerLng}&radius=${radius}`;
      }

      const res = await api.get(query);
      const newRooms = res.data.content || [];
      
      setRooms(prev => {
        // If this is a fresh search (pageToFetch = 0) AND we actually asked to reset
        // Wait, to safely reset on search change, we need a flag or rely on `rooms.length === 0`
        // Actually, if pageToFetch === 0, we should only replace if we explicitly cleared the list!
        // But for looping, pageToFetch hits 0 naturally. So we should ALWAYS append, UNLESS it's a completely new search!
        if (prev.length === 0 && pageToFetch === 0) return newRooms;
        return [...prev, ...newRooms];
      });
      setTotalElements(res.data.totalElements || 0);
      
      if (res.data.last) {
        nextPageRef.current = 0;
      } else {
        nextPageRef.current = pageToFetch + 1;
      }
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách phòng', 'error');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (fetchTrigger >= 0) {
      fetchRooms();
    }
  }, [fetchTrigger]);

  // When filters or map view changes, clear the list and reset pagination
  useEffect(() => {
    setRooms([]);
    nextPageRef.current = 0;
    setFetchTrigger(prev => prev + 1);
  }, [searchParams, isMapView, centerLat, centerLng, radius]);

  const handleApplyFilters = async () => {
    const params: any = {};
    if (search) params.search = search;
    if (priceMin) params.priceMin = priceMin;
    if (priceMax) params.priceMax = priceMax;
    if (areaMin) params.areaMin = areaMin;
    if (areaMax) params.areaMax = areaMax;
    if (selectedAmenities.size > 0) {
      params.amenityIds = Array.from(selectedAmenities).join(',');
    }
    
    // Nếu có từ khóa tìm kiếm và đang ở chế độ bản đồ, tự động tìm tọa độ (Geocoding)
    if (search) {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search + ', Hà Nội, Việt Nam')}&limit=1`);
        const data = await response.json();
        if (data && data.length > 0) {
          setCenterLat(parseFloat(data[0].lat));
          setCenterLng(parseFloat(data[0].lon));
        }
      } catch (err) {
        console.error("Geocoding failed", err);
      }
    }

    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearFilters = () => {
    setSearch('');
    setPriceMin('');
    setPriceMax('');
    setAreaMin('');
    setAreaMax('');
    setSelectedAmenities(new Set());
    setSearchParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAmenityCheck = (id: number) => {
    const updated = new Set(selectedAmenities);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedAmenities(updated);
  };

  const handleToggleFavorite = async (roomId: number, e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Vui lòng đăng nhập để lưu yêu thích', 'warning');
      return;
    }
    if (user.role !== 'TENANT') {
      showToast('Chỉ tài khoản Người thuê mới dùng được tính năng này', 'warning');
      return;
    }

    const isFav = favorites.has(roomId);
    try {
      if (isFav) {
        await api.delete(`/favorites/${roomId}`);
        setFavorites(prev => {
          const next = new Set(prev);
          next.delete(roomId);
          return next;
        });
        showToast('Đã xóa khỏi danh sách yêu thích', 'success');
      } else {
        await api.post(`/favorites/${roomId}`);
        setFavorites(prev => {
          const next = new Set(prev);
          next.add(roomId);
          return next;
        });
        showToast('Đã lưu vào danh sách yêu thích', 'success');
      }
    } catch (err) {
      showToast('Có lỗi xảy ra', 'error');
    }
  };

  const formatPrice = (p: number) => {
    if (p >= 1000000) {
      return (p / 1000000).toFixed(1).replace('.0', '') + ' triệu/tháng';
    }
    return p.toLocaleString('vi-VN') + ' đ/tháng';
  };

  // removed getPageNumbers function

  return (
    <div className="container-full">
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link>
        <span className="separator">/</span>
        <span className="current">Tìm phòng trọ</span>
      </div>

      <div className="section-header">
        <h2>Tìm Kiếm Phòng Trọ</h2>
      </div>

      {/* Sticky Toolbar */}
      <div className="sticky-toolbar">
        <p style={{ margin: 0, fontWeight: 500, color: 'var(--text-main)' }}>
          Tìm thấy {totalElements} phòng trọ phù hợp với tiêu chí của bạn
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: 'var(--bg-card)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <button 
            className={`btn btn-sm ${!isMapView ? 'btn-primary' : 'btn-outline'}`} 
            style={{ border: 'none' }}
            onClick={() => setIsMapView(false)}
          >
            <List size={16} /> Dạng List
          </button>
          <button 
            className={`btn btn-sm ${isMapView ? 'btn-primary' : 'btn-outline'}`} 
            style={{ border: 'none' }}
            onClick={() => setIsMapView(true)}
          >
            <Map size={16} /> Bản đồ
          </button>
        </div>
      </div>

      <div className={`search-layout ${isMapView ? 'with-map' : ''}`}>
        {/* Sidebar Filters */}
        <aside className="sidebar-filter">
          <div className="filter-section">
            <h3>Tìm kiếm</h3>
            <input
              type="text"
              className="input-control"
              placeholder="Địa chỉ, từ khóa..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-section">
            <h3>Khoảng giá (VNĐ)</h3>
            <div className="range-inputs">
              <input
                type="number"
                className="input-control"
                placeholder="Từ"
                value={priceMin}
                onChange={(e) => setPriceMin(e.target.value)}
              />
              <input
                type="number"
                className="input-control"
                placeholder="Đến"
                value={priceMax}
                onChange={(e) => setPriceMax(e.target.value)}
              />
            </div>
          </div>
          
          {isMapView && (
            <div className="filter-section">
              <h3>Bán kính tìm kiếm (km)</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input 
                  type="range" 
                  min="1" max="20" 
                  value={radius} 
                  onChange={(e) => setRadius(e.target.value)} 
                  style={{ flex: 1 }}
                />
                <span style={{ fontWeight: 'bold' }}>{radius} km</span>
              </div>
            </div>
          )}

          <div className="filter-section">
            <h3>Diện tích (m²)</h3>
            <div className="range-inputs">
              <input
                type="number"
                className="input-control"
                placeholder="Từ"
                value={areaMin}
                onChange={(e) => setAreaMin(e.target.value)}
              />
              <input
                type="number"
                className="input-control"
                placeholder="Đến"
                value={areaMax}
                onChange={(e) => setAreaMax(e.target.value)}
              />
            </div>
          </div>

          {allAmenities.length > 0 && (
            <div className="filter-section">
              <h3>Tiện ích</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '200px', overflowY: 'auto' }}>
                {allAmenities.map(am => (
                  <label key={am.id} className="amenity-checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedAmenities.has(am.id)}
                      onChange={() => handleAmenityCheck(am.id)}
                    />
                    <span>{am.amenityName}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button onClick={handleClearFilters} className="btn btn-outline btn-sm" style={{ flex: 1 }}>Xóa lọc</button>
            <button onClick={handleApplyFilters} className="btn btn-primary btn-sm" style={{ flex: 1.5 }}>Áp dụng</button>
          </div>
        </aside>

        {/* Listings Content */}
        <main className="feed-column">
          <>
            {loading ? (
              <>
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-img" style={{ height: '300px' }} />
                  <div style={{ padding: '1.125rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    <div className="skeleton-line short" />
                    <div className="skeleton-line medium" />
                    <div className="skeleton-line full" />
                  </div>
                </div>
              ))}
            </>
          ) : rooms.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🔍</div>
              <h3>Không tìm thấy phòng trọ</h3>
              <p>Không có phòng trọ nào khớp với bộ lọc của bạn. Hãy thử nới lỏng các tiêu chí.</p>
              <button onClick={handleClearFilters} className="btn btn-outline btn-sm">Xóa bộ lọc</button>
            </div>
          ) : (
            <>
              {rooms.map((room, index) => {
                const isFav = favorites.has(room.id);
                const isLastElement = index === rooms.length - 1;
                
                return (
                  <div 
                    key={`${room.id}-${index}`} 
                    className="feed-post animate-fadeInUp"
                    ref={isLastElement ? lastRoomElementRef : null}
                  >
                    {/* Header: Landlord Info */}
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

                    {/* Body: Text Content */}
                    <div className="feed-post-body">
                      <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                        <Link to={`/rooms/${room.id}`} style={{ color: 'var(--text-heading)' }}>{room.roomName}</Link>
                      </h3>
                      <p style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {room.description}
                      </p>
                    </div>

                    {/* Media: Image */}
                    <Link to={`/rooms/${room.id}`} className="feed-post-media" style={{ display: 'block' }}>
                      <RoomImageSlider images={room.images} />
                    </Link>

                    {/* Info Box: Price & Area */}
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
                      <button 
                        onClick={(e) => handleToggleFavorite(room.id, e)} 
                        className={`feed-action-btn ${isFav ? 'active' : ''}`}
                      >
                        <Heart className="feed-post-action-icon" size={20} fill={isFav ? 'currentColor' : 'none'} /> 
                        {isFav ? 'Đã lưu' : 'Lưu phòng'}
                      </button>
                      <button className="feed-action-btn" onClick={() => window.location.href=`/rooms/${room.id}`}>
                        <svg className="feed-post-action-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                        Bình luận
                      </button>
                      <button className="feed-action-btn" onClick={() => {
                        navigator.clipboard.writeText(window.location.origin + `/rooms/${room.id}`);
                        showToast('Đã copy link', 'success');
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

              {/* Loading Indicator */}
              {loadingMore && (
                <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                  <div className="spinner-border" style={{ width: '1.5rem', height: '1.5rem', borderWidth: '0.2em' }}></div>
                </div>
              )}
            </>
          )}
          </>
        </main>

        {isMapView && (
          <aside className="map-fixed-container">
            <RoomMapDisplay 
              rooms={rooms}
              centerLat={centerLat}
              centerLng={centerLng}
              radius={Number(radius)}
              onCenterChange={(lat, lng) => { setCenterLat(lat); setCenterLng(lng); }}
            />
          </aside>
        )}
      </div>
    </div>
  );
};
