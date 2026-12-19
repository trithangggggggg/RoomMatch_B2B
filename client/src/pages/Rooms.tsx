import { ActiveFilters, RoomFilters } from '../components/RoomFilters';
import { SORT_OPTIONS, updateParams } from '../constants/roomFilters';
import { isInVietnam } from '../components/map/mapConfig';
import { searchVietnamPlaces, stripAccents, type GeoPlace } from '../utils/vietnamGeocoder';
import './Rooms.css';
import React, { lazy, Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { Map, List, SlidersHorizontal } from 'lucide-react';
import api from '../apis/axiosClient';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '../apis/queryClient';
import { ListingGridSkeleton } from '../components/skeleton/ListingCardSkeleton';
import { SkeletonBox } from '../components/skeleton/SkeletonBox';
import { ListingCard } from '../components/ListingCard';
import { RoomsNotFoundBanner } from '../components/ConciergeBanner';
import { useRoomFavorites } from '../hooks/useRoomFavorites';

const RoomMapDisplay = lazy(() => import('../components/RoomMapDisplay').then(m => ({ default: m.RoomMapDisplay })));

interface RoomPage {
  content: Room[];
  number: number;
  last: boolean;
}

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

  const sortBy = searchParams.get('sortBy') ?? 'ranked';
  const direction = searchParams.get('direction')?.toUpperCase() ?? 'DESC';
  const sortIndex = SORT_OPTIONS.findIndex(item => item.sortBy === sortBy && item.direction === direction);
  const applied = updateParams(searchParams, { sortBy: '', direction: '' });
  const geocoding = React.useRef<AbortController | null>(null);
  useEffect(() => () => geocoding.current?.abort(), [searchParams]);

  // Map & radius anchor state (anchor stays fixed until user explicitly sets GPS / searches address / pins on map)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [isMapView, setIsMapView] = useState(false);
  const [radiusEnabled, setRadiusEnabled] = useState(Boolean(searchParams.get('radius')));
  const [radius, setRadius] = useState(searchParams.get('radius') || '5');
  const [centerLat, setCenterLat] = useState(21.0285);
  const [centerLng, setCenterLng] = useState(105.8542);
  const [anchorLabel, setAnchorLabel] = useState('Trung tâm Hà Nội');
  const [isPinning, setIsPinning] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geocodingPlace, setGeocodingPlace] = useState(false);

  const { favorites, handleToggleFavorite } = useRoomFavorites();
  const { data: allAmenities = [] } = useQuery({
    queryKey: queryKeys.amenities,
    queryFn: () => api.get<Amenity[]>('/amenities').then(r => r.data),
  });
  const paramsString = searchParams.toString();
  const filters = new URLSearchParams(paramsString);
  if (radiusEnabled) {
    filters.set('lat', String(centerLat));
    filters.set('lng', String(centerLng));
    filters.set('radius', radius);
  }
  filters.sort();
  const filterKey = filters.toString();
  const pageSize = isMapView ? '60' : '9';
  const { data, isPending, isFetching, isFetchingNextPage, isError, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: [...queryKeys.roomsList(filterKey), pageSize],
    staleTime: 60_000,
    refetchOnMount: true,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams(filterKey);
      params.set('page', String(pageParam));
      params.set('size', pageSize);
      return (await api.get<RoomPage>('/rooms', { params, signal })).data;
    },
    getNextPageParam: lastPage => lastPage.last || !lastPage.content.length ? undefined : lastPage.number + 1,
  });
  const rooms = data?.pages.flatMap(page => page.content) ?? [];
  const sentinel = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasNextPage || isFetching || isError) return;
    // Map pins must not depend on scrolling the list beside the map.
    if (isMapView) {
      void fetchNextPage({ cancelRefetch: false });
      return;
    }
    const target = sentinel.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void fetchNextPage({ cancelRefetch: false });
      }
    }, { rootMargin: '250px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isFetching, isError, isMapView, fetchNextPage, filterKey, rooms.length]);

  const commit = (params: URLSearchParams) => {
    const next = updateParams(params, {
      sortBy: searchParams.get('sortBy') ?? '',
      direction: searchParams.get('direction') ?? '',
    });
    setFiltersOpen(false);
    setSearchParams(next);
  };

  const handleClearFilters = () => {
    geocoding.current?.abort();
    setRadiusEnabled(false);
    setIsPinning(false);
    commit(new URLSearchParams());
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt của bạn không hỗ trợ định vị GPS.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocating(false);
        const { latitude, longitude } = position.coords;
        if (!isInVietnam(latitude, longitude)) {
          showToast('Vị trí GPS của bạn đang nằm ngoài phạm vi Việt Nam.', 'warning');
          return;
        }
        setCenterLat(latitude);
        setCenterLng(longitude);
        setAnchorLabel('Vị trí hiện tại của bạn');
        setRadiusEnabled(true);
        setIsPinning(false);
        setIsMapView(true);
        setFiltersOpen(false);
        showToast(`Đã đặt tâm tìm kiếm tại vị trí của bạn (${radius} km).`, 'success');
      },
      error => {
        setLocating(false);
        const msg = error.code === error.PERMISSION_DENIED
          ? 'Bạn đã từ chối quyền truy cập vị trí. Hãy cho phép định vị hoặc ghim trực tiếp trên bản đồ.'
          : 'Không lấy được vị trí hiện tại. Vui lòng thử lại hoặc nhập địa điểm.';
        showToast(msg, 'warning');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const applyPlaceSelection = (place: GeoPlace, forceClearSearch = false) => {
    setCenterLat(place.lat);
    setCenterLng(place.lng);
    setAnchorLabel(place.name);
    setRadiusEnabled(true);
    setIsPinning(false);
    setIsMapView(true);
    setFiltersOpen(false);

    // Nếu trước đó đang lọc từ khóa ở tỉnh/quận khác xung đột với vị trí mới -> tự gỡ từ khóa cũ để tránh 0 phòng oan
    const currentKeyword = searchParams.get('search')?.trim();
    if (currentKeyword) {
      const kwNorm = stripAccents(currentKeyword);
      const placeNorm = stripAccents(`${place.name} ${place.address}`);
      if (forceClearSearch || !placeNorm.includes(kwNorm)) {
        setSearchParams(updateParams(searchParams, { search: '' }));
      }
    }
    showToast(`Đã đặt tâm tìm kiếm quanh ${place.name} (${radius} km).`, 'success');
  };

  const handleLocateAddress = async (queryText: string) => {
    geocoding.current?.abort();
    const controller = new AbortController();
    geocoding.current = controller;
    setGeocodingPlace(true);
    try {
      const places = await searchVietnamPlaces(queryText, controller.signal, 3);
      if (controller.signal.aborted) return;
      const best = places[0];
      if (!best) {
        showToast(
          `Không tìm thấy địa điểm khớp với "${queryText}". Vui lòng chọn từ gợi ý hoặc nhập kèm Quận/Thành phố.`,
          'warning'
        );
        return;
      }
      applyPlaceSelection(best);
    } catch {
      if (!controller.signal.aborted) showToast('Không tra cứu được tọa độ địa điểm. Vui lòng thử lại.', 'warning');
    } finally {
      if (!controller.signal.aborted) setGeocodingPlace(false);
    }
  };

  const handlePinLocation = (lat: number, lng: number) => {
    if (!isInVietnam(lat, lng)) {
      showToast('Vui lòng ghim vị trí trong lãnh thổ Việt Nam.', 'warning');
      return;
    }
    setCenterLat(lat);
    setCenterLng(lng);
    setAnchorLabel(`Điểm đã ghim (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    setRadiusEnabled(true);
    setIsPinning(false);
    showToast(`Đã ghim tâm tìm kiếm mới (bán kính ${radius} km).`, 'success');
  };

  const handleStartPinning = () => {
    setIsMapView(true);
    setIsPinning(prev => !prev);
    setFiltersOpen(false);
  };

  const handleApplyFilters = async (params: URLSearchParams) => {
    for (const field of ['price', 'area']) {
      const min = params.get(field + 'Min');
      const max = params.get(field + 'Max');
      if (min && max && Number(min) > Number(max)) {
        showToast('Giá trị “Từ” phải nhỏ hơn hoặc bằng giá trị “Đến”', 'warning');
        return;
      }
    }

    geocoding.current?.abort();
    const search = params.get('search');
    if (isMapView && search && search !== searchParams.get('search')) {
      const controller = new AbortController();
      geocoding.current = controller;
      try {
        const places = await searchVietnamPlaces(search, controller.signal, 1);
        const best = places[0];
        if (best && !controller.signal.aborted) {
          setCenterLat(best.lat);
          setCenterLng(best.lng);
        }
      } catch {
        if (!controller.signal.aborted) showToast('Không tìm được tọa độ, giữ nguyên tâm bản đồ.', 'warning');
      }
      if (controller.signal.aborted) return;
    }
    commit(params);
  };

  return (
    <div className={`container-full search-page${isMapView ? ' map-search-page' : ''}`}>
      <div className={`search-layout${isMapView ? ' with-map' : ''}${filtersCollapsed ? ' filters-collapsed' : ''}`}>
        <RoomFilters key={applied.toString()} params={applied} amenities={allAmenities}
          open={filtersOpen} onClose={() => setFiltersOpen(false)}
          collapsed={filtersCollapsed} onToggleCollapse={() => setFiltersCollapsed(value => !value)}
          radius={radius}
          radiusEnabled={radiusEnabled}
          anchorLabel={anchorLabel}
          isPinning={isPinning}
          locating={locating}
          geocodingPlace={geocodingPlace}
          onRadiusChange={setRadius}
          onToggleRadius={enabled => { setRadiusEnabled(enabled); if (!enabled) setIsPinning(false); }}
          onUseCurrentLocation={handleUseCurrentLocation}
          onLocateAddress={handleLocateAddress}
          onSelectPlace={applyPlaceSelection}
          onStartPinning={handleStartPinning}
          onApply={handleApplyFilters} onClear={handleClearFilters} />
        <main className="results-pane" aria-label="Kết quả tìm phòng">
          <div className="sticky-toolbar">
            <label className="room-sort">
              Sắp xếp
              <select value={Math.max(0, sortIndex)} onChange={event => {
                const option = SORT_OPTIONS[Number(event.target.value)];
                setSearchParams(updateParams(searchParams, { sortBy: option.sortBy, direction: option.direction }));
              }}>
                {SORT_OPTIONS.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
              </select>
            </label>
            <div className="room-view-switch">
              <button type="button" aria-pressed={!isMapView} onClick={() => setIsMapView(false)}>
                <List size={16} /> Danh sách
              </button>
              <button type="button" aria-pressed={isMapView} onClick={() => setIsMapView(true)}>
                <Map size={16} /> Bản đồ
              </button>
            </div>
          </div>
          <ActiveFilters
            params={applied}
            amenities={allAmenities}
            onApply={commit}
            onClear={handleClearFilters}
            radiusEnabled={radiusEnabled}
            radius={radius}
            anchorLabel={anchorLabel}
            onClearRadius={() => { setRadiusEnabled(false); setIsPinning(false); }}
          />
          <button className="btn btn-outline mobile-filter-toggle" aria-expanded={filtersOpen}
            aria-controls="room-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
            <SlidersHorizontal size={16} /> Bộ lọc tìm phòng
          </button>
          <div className="feed-column">
            {isPending ? (
              <ListingGridSkeleton count={9} />
            ) : isError && !data ? (
              <button className="btn btn-outline" onClick={() => refetch()}>Thử tải lại danh sách phòng</button>
            ) : rooms.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🔍</div>
                <h3>Không tìm thấy phòng trọ</h3>
                <p>
                  {radiusEnabled
                    ? `Chưa có phòng đang hiển thị trong bán kính ${radius} km quanh ${anchorLabel}.`
                    : 'Không có phòng trọ nào khớp với bộ lọc của bạn. Hãy thử nới lỏng các tiêu chí.'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {radiusEnabled && Number(radius) < 15 && (
                    <button type="button" onClick={() => setRadius('15')} className="btn btn-primary btn-sm">
                      Mở rộng lên 15 km
                    </button>
                  )}
                  <button type="button" onClick={handleClearFilters} className="btn btn-outline btn-sm">
                    Xóa bộ lọc
                  </button>
                </div>
              </div>
            ) : (
              <>
                {rooms.map(room => (
                  <div key={room.id} className="listing-cell">
                    <ListingCard room={room} saved={favorites.has(room.id)} onSave={handleToggleFavorite} />
                  </div>
                ))}
                {isFetchingNextPage && <ListingGridSkeleton count={3} />}
              </>
            )}
          </div>
          {hasNextPage && (isError
            ? <button className="btn btn-outline" onClick={() => fetchNextPage()}>Thử tải thêm phòng</button>
            : !isMapView && <div ref={sentinel} aria-hidden="true" style={{ height: 1 }} />)}
          {!isPending && !hasNextPage && rooms.length > 0 && (
            <RoomsNotFoundBanner currentSearch={searchParams.get('search') || ''} />
          )}
        </main>

        {isMapView && (
          <aside className="map-fixed-container">
            <Suspense fallback={<SkeletonBox height={520} />}>
              <RoomMapDisplay
                rooms={rooms}
                loading={isFetching}
                centerLat={centerLat}
                centerLng={centerLng}
                radius={Number(radius)}
                radiusEnabled={radiusEnabled}
                anchorLabel={anchorLabel}
                isPinning={isPinning}
                locating={locating}
                onPinLocation={handlePinLocation}
                onTogglePinning={() => setIsPinning(prev => !prev)}
                onUseCurrentLocation={handleUseCurrentLocation}
              />
            </Suspense>
          </aside>
        )}
      </div>
    </div>
  );
};
