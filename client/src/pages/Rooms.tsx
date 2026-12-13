import { roomTypeLabels } from '../types/roomType';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { Map, List } from 'lucide-react';
import api from '../apis/axiosClient';
import { RoomMapDisplay } from '../components/RoomMapDisplay';
import { ListingCard } from '../components/ListingCard';
import { useRoomFavorites } from '../hooks/useRoomFavorites';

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
  const { showToast } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Trạng thái bộ lọc
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [priceMin, setPriceMin] = useState(searchParams.get('priceMin') || '');
  const [priceMax, setPriceMax] = useState(searchParams.get('priceMax') || '');
  const [areaMin, setAreaMin] = useState(searchParams.get('areaMin') || '');
  const [areaMax, setAreaMax] = useState(searchParams.get('areaMax') || '');
  const [selectedAmenities, setSelectedAmenities] = useState<Set<number>>(new Set());

  // Map state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isMapView, setIsMapView] = useState(false);
  const [radius, setRadius] = useState(searchParams.get('radius') || '5');
  const [centerLat, setCenterLat] = useState(21.0285);
  const [centerLng, setCenterLng] = useState(105.8542);

  // Trạng thái dữ liệu
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const { favorites, handleToggleFavorite } = useRoomFavorites();
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(false);
  
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const lastRoomRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lastRoom = lastRoomRef.current;
    if (!lastRoom || !hasMore || loading || loadingMore || isMapView) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setPage(previous => previous + 1);
      }
    });
    observer.observe(lastRoom);
    return () => observer.disconnect();
  }, [rooms, hasMore, loading, loadingMore, isMapView]);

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
  const paramsString = searchParams.toString();
  const filterKey = JSON.stringify([paramsString, isMapView, centerLat, centerLng, radius]);
  const previousFilter = React.useRef(filterKey);

  useEffect(() => {
    if (previousFilter.current !== filterKey) {
      previousFilter.current = filterKey;
      setHasMore(false);
      setRooms([]);
      if (page !== 0) {
        setPage(0);
        return;
      }
    }
    const controller = new AbortController();
    const params = new URLSearchParams(paramsString);
    params.set('page', String(page));
    params.set('size', '9');
    if (isMapView) {
      params.set('lat', String(centerLat));
      params.set('lng', String(centerLng));
      params.set('radius', radius);
    }
    setLoading(page === 0);
    setLoadingMore(page > 0);
    api.get('/rooms', { params, signal: controller.signal })
      .then(({ data }) => {
        setRooms(previous => page === 0 ? data.content : [...previous, ...data.content]);
        setTotalElements(data.totalElements);
        setHasMore(!data.last && data.content.length > 0);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHasMore(false);
          showToast('Không thể tải danh sách phòng', 'error');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      });
    return () => controller.abort();
  }, [filterKey, paramsString, isMapView, centerLat, centerLng, radius, page, showToast]);

  useEffect(() => {
    const params = new URLSearchParams(paramsString);
    setSearch(params.get('search') || '');
    setPriceMin(params.get('priceMin') || '');
    setPriceMax(params.get('priceMax') || '');
    setAreaMin(params.get('areaMin') || '');
    setAreaMax(params.get('areaMax') || '');
    setSelectedAmenities(new Set((params.get('amenityIds') || '').split(',').filter(Boolean).map(Number)));
  }, [paramsString]);

  const handleApplyFilters = async () => {
    if ([priceMin, priceMax, areaMin, areaMax].some(value => Number(value) < 0)) {
      showToast('Giá và diện tích phải từ 0 trở lên', 'warning');
      return;
    }
    if ((priceMin && priceMax && Number(priceMin) > Number(priceMax)) ||
        (areaMin && areaMax && Number(areaMin) > Number(areaMax))) {
      showToast('Giá trị “Từ” phải nhỏ hơn hoặc bằng giá trị “Đến”', 'warning');
      return;
    }
    setFiltersOpen(false);
    const params: any = {};
    if (search) params.search = search;
    if (priceMin) params.priceMin = priceMin;
    if (searchParams.get('roomType')) params.roomType = searchParams.get('roomType');
    if (priceMax) params.priceMax = priceMax;
    if (areaMin) params.areaMin = areaMin;
    if (areaMax) params.areaMax = areaMax;
    if (selectedAmenities.size > 0) {
      params.amenityIds = Array.from(selectedAmenities).join(',');
    }
    
    // Nếu có từ khóa tìm kiếm và đang ở chế độ bản đồ, tự động tìm tọa độ (Geocoding)
    if (isMapView && search.trim()) {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search.trim() + ', Việt Nam')}&limit=1`);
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


  // removed getPageNumbers function

  return (
    <div className={`container-full search-page${isMapView ? " map-search-page" : ""}`}>
      <div className={`search-layout ${isMapView ? 'with-map' : ''}`}>
        {/* Sidebar Filters */}
        <aside id="room-filters" className={`sidebar-filter ${filtersOpen ? 'filter-open' : ''}`}>
          <div className="filter-heading"><h2>Bộ lọc tìm kiếm</h2><button className="filter-close btn btn-outline btn-sm" onClick={() => setFiltersOpen(false)}>Đóng</button></div>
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
              <div className="amenity-list">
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
        <main className="results-pane">
      {/* Sticky Toolbar */}
      <div className="sticky-toolbar">
        <h1>{totalElements} phòng trọ{searchParams.get('search') && ` tại ${searchParams.get('search')}`}</h1>
        <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: 'var(--bg-card)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <button 
            className={`btn btn-sm ${!isMapView ? 'btn-primary' : 'btn-outline'}`} 
            style={{ border: 'none' }}
            onClick={() => setIsMapView(false)}
          >
            <List size={16} /> Danh sách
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

      <div className="active-search-filters">
        {searchParams.has('roomType') && <button onClick={() => { const next = new URLSearchParams(searchParams); next.delete('roomType'); setSearchParams(next); }}>{Object.hasOwn(roomTypeLabels, searchParams.get('roomType')!) ? roomTypeLabels[searchParams.get('roomType')!] : 'Loại khác'} ×</button>}
        {(['search', 'priceMax', 'priceMin', 'areaMin', 'areaMax'] as const).map(key => {
          const value = searchParams.get(key);
          if (!value) return null;
          const label = {search: value, priceMax: '≤ ' + Number(value).toLocaleString('vi-VN') + ' đ', priceMin: '≥ ' + Number(value).toLocaleString('vi-VN') + ' đ', areaMin: 'Từ ' + value + ' m²', areaMax: 'Đến ' + value + ' m²'}[key];
          return <button key={key} aria-label={'Bỏ bộ lọc ' + label} onClick={() => { const next = new URLSearchParams(searchParams); next.delete(key); setSearchParams(next); }}>{label} ×</button>;
        })}
      </div>
      <button className="btn btn-outline mobile-filter-toggle" aria-expanded={filtersOpen} aria-controls="room-filters" onClick={() => setFiltersOpen(!filtersOpen)}>{filtersOpen ? 'Đóng bộ lọc' : 'Bộ lọc tìm phòng'}</button>
          <div className="feed-column">
          <>
            {loading ? (
              <>
              {[1, 2, 3].map(i => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-img" />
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
                    className="listing-cell"
                    ref={isLastElement ? lastRoomRef : null}
                  >
                    <ListingCard room={room} saved={isFav} onSave={handleToggleFavorite} />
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
          </div>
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
