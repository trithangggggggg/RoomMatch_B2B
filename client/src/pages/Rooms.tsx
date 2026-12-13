import { ActiveFilters, RoomFilters } from '../components/RoomFilters';
import { SORT_OPTIONS, updateParams } from '../constants/roomFilters';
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
import { useRoomFavorites } from '../hooks/useRoomFavorites';

const RoomMapDisplay = lazy(() => import('../components/RoomMapDisplay').then(m => ({ default: m.RoomMapDisplay })));

interface RoomPage {
  content: Room[];
  number: number;
  last: boolean;
  totalElements: number;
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

  const sortBy = searchParams.get('sortBy') ?? 'createdAt';
  const direction = searchParams.get('direction')?.toUpperCase() ?? 'DESC';
  const sortIndex = SORT_OPTIONS.findIndex(item => item.sortBy === sortBy && item.direction === direction);
  const applied = updateParams(searchParams, { sortBy: '', direction: '' });
  const geocoding = React.useRef<AbortController | null>(null);
  useEffect(() => () => geocoding.current?.abort(), [searchParams]);

  // Map state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isMapView, setIsMapView] = useState(false);
  const [radius, setRadius] = useState(searchParams.get('radius') || '5');
  const [centerLat, setCenterLat] = useState(21.0285);
  const [centerLng, setCenterLng] = useState(105.8542);

  const { favorites, handleToggleFavorite } = useRoomFavorites();
  const { data: allAmenities = [] } = useQuery({
    queryKey: queryKeys.amenities,
    queryFn: () => api.get<Amenity[]>('/amenities').then(r => r.data),
  });
  const paramsString = searchParams.toString();
  const filters = new URLSearchParams(paramsString);
  if (isMapView) {
    filters.set('lat', String(centerLat));
    filters.set('lng', String(centerLng));
    filters.set('radius', radius);
  }
  filters.sort();
  const filterKey = filters.toString();
  const { data, isPending, isFetching, isFetchingNextPage, isError, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: queryKeys.roomsList(filterKey),
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams(filterKey);
      params.set('page', String(pageParam));
      params.set('size', '9');
      return (await api.get<RoomPage>('/rooms', { params, signal })).data;
    },
    getNextPageParam: lastPage => lastPage.last ? undefined : lastPage.number + 1,
  });
  const rooms = data?.pages.flatMap(page => page.content) ?? [];
  const totalElements = data?.pages[0].totalElements ?? 0;
  const sentinel = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasNextPage || isFetching || isError || isMapView) return;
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
    commit(new URLSearchParams());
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
        const query = new URLSearchParams({ format: 'json', q: search + ', Việt Nam', limit: '1', countrycodes: 'vn' });
        const response = await fetch('https://nominatim.openstreetmap.org/search?' + query, { signal: controller.signal });
        const [location] = await response.json();
        if (location && !controller.signal.aborted) {
          setCenterLat(Number(location.lat));
          setCenterLng(Number(location.lon));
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
      <div className={`search-layout ${isMapView ? 'with-map' : ''}`}>
        <RoomFilters key={applied.toString()} params={applied} amenities={allAmenities}
          open={filtersOpen} onClose={() => setFiltersOpen(false)}
          radius={isMapView ? radius : undefined} onRadiusChange={setRadius}
          onApply={handleApplyFilters} onClear={handleClearFilters} />
        <main className="results-pane">
          <div className="sticky-toolbar">
            <h1>{totalElements} phòng trọ{searchParams.get('search') && ` tại ${searchParams.get('search')}`}</h1>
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
          <ActiveFilters params={applied} amenities={allAmenities} onApply={commit} onClear={handleClearFilters} />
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
                <p>Không có phòng trọ nào khớp với bộ lọc của bạn. Hãy thử nới lỏng các tiêu chí.</p>
                <button onClick={handleClearFilters} className="btn btn-outline btn-sm">Xóa bộ lọc</button>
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
          {!isMapView && hasNextPage && (isError
            ? <button className="btn btn-outline" onClick={() => fetchNextPage()}>Thử tải thêm phòng</button>
            : <div ref={sentinel} aria-hidden="true" style={{ height: 1 }} />)}
        </main>

        {isMapView && (
          <aside className="map-fixed-container">
            <Suspense fallback={<SkeletonBox height={520} />}>
              <RoomMapDisplay
                rooms={rooms}
                centerLat={centerLat}
                centerLng={centerLng}
                radius={Number(radius)}
                onCenterChange={(lat, lng) => { setCenterLat(lat); setCenterLng(lng); }}
              />
            </Suspense>
          </aside>
        )}
      </div>
    </div>
  );
};
