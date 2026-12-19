import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, ChevronDown, LocateFixed, MapPin, Navigation, PanelLeftClose, Search, SlidersHorizontal, X } from 'lucide-react';
import { roomTypeLabels } from '../types/roomType';
import {
  AREA_PRESETS, CAPACITY_OPTIONS, FLOOR_OPTIONS, PRICE_PRESETS, QUICK_LOCATIONS,
  RATING_OPTIONS, ROOM_TYPE_OPTIONS, updateParams,
} from '../constants/roomFilters';
import { matchCuratedPlaces, searchVietnamPlaces, type GeoPlace } from '../utils/vietnamGeocoder';

interface Amenity { id: number; amenityName: string }
type Changes = Record<string, string>;
type Chip = { label: string; clear: Changes };

const RADIUS_PRESETS = ['2', '5', '10', '15'];

function amenityIds(params: URLSearchParams) {
  return [...new Set(params.getAll('amenityIds').flatMap(value => value.split(',')).filter(Boolean))];
}

function toggleAmenity(ids: string[], id: string) {
  return (ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]).sort().join(',');
}

function activeFilters(params: URLSearchParams, amenities: Amenity[]) {
  const chips: Chip[] = [];
  const add = (key: string, format: (value: string) => string) => {
    const value = params.get(key);
    if (value) chips.push({ label: format(value), clear: { [key]: '' } });
  };
  add('search', value => value);
  add('roomType', value => Object.hasOwn(roomTypeLabels, value) ? roomTypeLabels[value] : value);
  add('priceMin', value => 'Giá từ ' + Number(value).toLocaleString('vi-VN') + ' đ');
  add('priceMax', value => 'Giá đến ' + Number(value).toLocaleString('vi-VN') + ' đ');
  add('areaMin', value => 'Từ ' + value + ' m²');
  add('areaMax', value => 'Đến ' + value + ' m²');
  add('minCapacity', value => value + '+ người');
  if (params.get('verifiedOnly') === 'true') add('verifiedOnly', () => 'Chủ trọ đã xác thực eKYC');
  if (params.get('floorMin') && params.get('floorMin') === params.get('floorMax')) {
    chips.push({ label: 'Tầng ' + params.get('floorMin'), clear: { floorMin: '', floorMax: '' } });
  } else {
    add('floorMin', value => 'Từ tầng ' + value);
    add('floorMax', value => 'Đến tầng ' + value);
  }
  add('minRating', value => 'Từ ' + value + '★');
  const ids = amenityIds(params);
  for (const id of ids) {
    chips.push({
      label: amenities.find(item => String(item.id) === id)?.amenityName ?? 'Tiện ích #' + id,
      clear: { amenityIds: toggleAmenity(ids, id) },
    });
  }
  return chips;
}

interface FilterProps {
  params: URLSearchParams;
  amenities: Amenity[];
  onClear: () => void;
  onApply: (params: URLSearchParams) => void;
}

interface ActiveFiltersProps extends FilterProps {
  radiusEnabled?: boolean;
  radius?: string;
  anchorLabel?: string;
  onClearRadius?: () => void;
}

export function ActiveFilters({
  params,
  amenities,
  onClear,
  onApply,
  radiusEnabled,
  radius,
  anchorLabel,
  onClearRadius,
}: ActiveFiltersProps) {
  const chips = activeFilters(params, amenities);
  const totalCount = chips.length + (radiusEnabled ? 1 : 0);
  if (totalCount === 0) return null;
  return (
    <div className="active-search-filters">
      {radiusEnabled && onClearRadius && (
        <button
          type="button"
          aria-label={`Bỏ lọc bán kính quanh ${anchorLabel}`}
          onClick={onClearRadius}
        >
          <span>📍 {radius} km quanh {anchorLabel}</span>
          <X size={14} />
        </button>
      )}
      {chips.map(({ label, clear }, index) => (
        <button type="button" key={index} aria-label={'Bỏ bộ lọc ' + label} onClick={() => onApply(updateParams(params, clear))}>
          <span>{label}</span><X size={14} />
        </button>
      ))}
      {totalCount >= 2 && <button type="button" className="clear-all" onClick={onClear}>Xóa tất cả</button>}
    </div>
  );
}

interface OptionsProps {
  title: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

function Options({ title, options, value, onChange }: OptionsProps) {
  return (
    <section className="filter-section">
      <h3>{title}</h3>
      <div className="room-filter-options" role="group" aria-label={title}>
        {options.map(option => (
          <button key={option.value} type="button" aria-pressed={option.value === value}
            className={option.value === value ? 'filter-chip active' : 'filter-chip'}
            onClick={() => onChange(option.value)}>{option.label}</button>
        ))}
      </div>
    </section>
  );
}

function RangeFilter({ field, title, presets, params, change }: {
  field: 'price' | 'area'; title: string; presets: typeof PRICE_PRESETS;
  params: URLSearchParams; change: (changes: Changes) => void;
}) {
  const low = field + 'Min';
  const high = field + 'Max';
  const min = params.get(low) ?? '';
  const max = params.get(high) ?? '';
  return (
    <section className="filter-section">
      <h3>{title}</h3>
      <div className="room-filter-options">
        {presets.map(preset => {
          const active = min === preset.min && max === preset.max;
          return (
            <button type="button" key={preset.label} aria-pressed={active} className={active ? 'filter-chip active' : 'filter-chip'}
              onClick={() => change({ [low]: active ? '' : preset.min, [high]: active ? '' : preset.max })}>
              {preset.label}
            </button>
          );
        })}
      </div>
      <div className="range-inputs">
        <input className="input-control" type="number" min="0" step="any" placeholder="Từ" aria-label={title + ' từ'}
          value={min} onChange={e => change({ [low]: e.target.value })} />
        <input className="input-control" type="number" min="0" step="any" placeholder="Đến" aria-label={title + ' đến'}
          value={max} onChange={e => change({ [high]: e.target.value })} />
      </div>
    </section>
  );
}

interface SidebarProps extends FilterProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  open: boolean;
  onClose: () => void;
  radius: string;
  radiusEnabled: boolean;
  anchorLabel: string;
  isPinning: boolean;
  locating: boolean;
  geocodingPlace: boolean;
  onRadiusChange: (radius: string) => void;
  onToggleRadius: (enabled: boolean) => void;
  onUseCurrentLocation: () => void;
  onLocateAddress: (query: string) => Promise<void> | void;
  onSelectPlace: (place: GeoPlace, clearKeyword?: boolean) => void;
  onStartPinning: () => void;
}

export function RoomFilters({
  collapsed,
  onToggleCollapse,
  params,
  amenities,
  open,
  onClose,
  onApply,
  onClear,
  radius,
  radiusEnabled,
  anchorLabel,
  isPinning,
  locating,
  geocodingPlace,
  onRadiusChange,
  onToggleRadius,
  onUseCurrentLocation,
  onLocateAddress,
  onSelectPlace,
  onStartPinning,
}: SidebarProps) {
  const [draft, setDraft] = useState(params);
  const [expanded, setExpanded] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeoPlace[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);

  const suggestBoxRef = useRef<HTMLDivElement>(null);

  const change = (changes: Changes) => setDraft(current => updateParams(current, changes));
  const get = (key: string) => draft.get(key) ?? '';
  const count = activeFilters(draft, amenities).length + (radiusEnabled ? 1 : 0);
  const selected = amenityIds(draft);
  const floor = FLOOR_OPTIONS.find(option => option.min === get('floorMin') && option.max === get('floorMax'));

  // Smart landmark hint if user types a university/landmark into the top keyword search box
  const keywordText = get('search').trim();
  const keywordLandmarkHint = keywordText.length >= 3 ? matchCuratedPlaces(keywordText, 1)[0] : undefined;

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open, onClose]);

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target as Node)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Instant curated match + debounced live Vietnam geocoding for place autocomplete
  useEffect(() => {
    if (!suggestOpen) return;
    const q = placeQuery.trim();
    const instant = matchCuratedPlaces(q, 5);
    setSuggestions(instant);
    setActiveIdx(-1);

    if (q.length < 2) {
      setSuggestLoading(false);
      return;
    }

    const controller = new AbortController();
    setSuggestLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const remote = await searchVietnamPlaces(q, controller.signal, 6);
        if (!controller.signal.aborted) {
          setSuggestions(remote);
        }
      } finally {
        if (!controller.signal.aborted) setSuggestLoading(false);
      }
    }, 260);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [placeQuery, suggestOpen]);

  const handleChooseSuggestion = (place: GeoPlace) => {
    setPlaceQuery(place.name);
    setSuggestOpen(false);
    setActiveIdx(-1);
    onSelectPlace(place);
  };

  return (
    <>
      {open && <div className="filter-backdrop" onClick={onClose} />}
      <aside id="room-filters" className={`sidebar-filter${open ? ' filter-open' : ''}`}>
        <div className="filter-heading">
          <h2><SlidersHorizontal size={17} /> Bộ lọc tìm kiếm</h2>
          <button type="button" className="filter-collapse" aria-expanded={!collapsed} aria-controls="room-filter-form"
            aria-label={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'} title={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
            onClick={onToggleCollapse}>
            {collapsed ? <SlidersHorizontal size={19} /> : <PanelLeftClose size={18} />}
          </button>
          <button type="button" className="filter-close btn btn-outline btn-sm" onClick={onClose}>Thu gọn</button>
        </div>
        <form id="room-filter-form" onSubmit={e => { e.preventDefault(); onApply(updateParams(draft, { search: get('search').trim() })); }}>
          <div className="filter-fields">
            <section className="filter-section">
              <h3><label htmlFor="filter-search">Tìm kiếm từ khóa / Khu vực</label></h3>
              <input type="search" className="input-control" id="filter-search" placeholder="Tên đường, quận, từ khóa..."
                value={get('search')} onChange={e => change({ search: e.target.value })} />
              {keywordLandmarkHint && (
                <button
                  type="button"
                  className="landmark-smart-hint"
                  onClick={() => {
                    const cleaned = updateParams(draft, { search: '' });
                    setDraft(cleaned);
                    setPlaceQuery(keywordLandmarkHint.name);
                    onSelectPlace(keywordLandmarkHint, true);
                  }}
                >
                  <MapPin size={13} />
                  <span>
                    Tìm phòng quanh <strong>{keywordLandmarkHint.name}</strong> ({radius} km)
                  </span>
                </button>
              )}
              <div className="room-filter-options">
                {QUICK_LOCATIONS.map(location => (
                  <button type="button" key={location} className="filter-chip" aria-pressed={get('search') === location}
                    onClick={() => change({ search: get('search') === location ? '' : location })}>{location}</button>
                ))}
              </div>
            </section>

            <section className="filter-section radius-filter-box">
              <label className="filter-verified radius-toggle">
                <span className="radius-toggle-text">
                  <Navigation size={15} />
                  <span>Tìm quanh vị trí</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={radiusEnabled}
                  onChange={e => onToggleRadius(e.target.checked)}
                />
              </label>

              <div className="radius-place-wrap" ref={suggestBoxRef}>
                <div className="radius-place-row">
                  <div className="radius-input-box">
                    <input
                      type="text"
                      className="input-control"
                      placeholder="VD: ĐH Thương Mại, Keangnam..."
                      aria-label="Nhập địa điểm muốn kiểm tra bán kính"
                      autoComplete="off"
                      value={placeQuery}
                      onFocus={() => setSuggestOpen(true)}
                      onChange={e => {
                        setPlaceQuery(e.target.value);
                        setSuggestOpen(true);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'ArrowDown' && suggestions.length > 0) {
                          e.preventDefault();
                          setSuggestOpen(true);
                          setActiveIdx(i => (i + 1) % suggestions.length);
                        } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveIdx(i => (i <= 0 ? suggestions.length - 1 : i - 1));
                        } else if (e.key === 'Escape') {
                          setSuggestOpen(false);
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          if (suggestOpen && activeIdx >= 0 && suggestions[activeIdx]) {
                            handleChooseSuggestion(suggestions[activeIdx]);
                          } else if (suggestOpen && suggestions.length > 0 && placeQuery.trim()) {
                            handleChooseSuggestion(suggestions[0]);
                          } else if (placeQuery.trim()) {
                            setSuggestOpen(false);
                            void onLocateAddress(placeQuery.trim());
                          }
                        }
                      }}
                    />
                    {placeQuery && (
                      <button
                        type="button"
                        className="radius-input-clear"
                        aria-label="Xóa ô địa điểm"
                        onClick={() => {
                          setPlaceQuery('');
                          setSuggestOpen(true);
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm radius-go-btn"
                    disabled={geocodingPlace || !placeQuery.trim()}
                    onClick={() => {
                      if (!placeQuery.trim()) return;
                      if (suggestions.length > 0 && placeQuery.trim().length >= 2) {
                        handleChooseSuggestion(suggestions[0]);
                      } else {
                        setSuggestOpen(false);
                        void onLocateAddress(placeQuery.trim());
                      }
                    }}
                  >
                    <Search size={13} />
                    <span>{geocodingPlace ? '...' : 'Đi tới'}</span>
                  </button>
                </div>

                {suggestOpen && (
                  <div className="radius-suggest-dropdown" role="listbox" aria-label="Gợi ý địa điểm">
                    {!placeQuery.trim() && (
                      <div className="radius-suggest-head">Địa điểm phổ biến</div>
                    )}
                    {suggestLoading && suggestions.length === 0 ? (
                      <div className="radius-suggest-empty">Đang tìm địa điểm tại Việt Nam...</div>
                    ) : suggestions.length === 0 ? (
                      <div className="radius-suggest-empty">
                        Không tìm thấy địa điểm khớp với “{placeQuery.trim()}”. Thử nhập kèm Quận/Thành phố.
                      </div>
                    ) : (
                      suggestions.map((place, idx) => (
                        <button
                          key={place.id}
                          type="button"
                          role="option"
                          aria-selected={idx === activeIdx}
                          className={`radius-suggest-item${idx === activeIdx ? ' is-active' : ''}`}
                          onClick={() => handleChooseSuggestion(place)}
                        >
                          <MapPin size={14} />
                          <div className="radius-suggest-copy">
                            <strong>{place.name}</strong>
                            <small>{place.address}</small>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="radius-quick-btns">
                <button type="button" className="filter-chip" disabled={locating} onClick={onUseCurrentLocation}>
                  <LocateFixed size={13} /> {locating ? 'Đang định vị...' : 'Vị trí của tôi'}
                </button>
                <button
                  type="button"
                  className={isPinning ? 'filter-chip active' : 'filter-chip'}
                  aria-pressed={isPinning}
                  onClick={onStartPinning}
                >
                  <MapPin size={13} /> {isPinning ? 'Đang chọn...' : 'Ghim bản đồ'}
                </button>
              </div>

              {radiusEnabled && (
                <div className="radius-active-meta">
                  <div className="radius-anchor-card" title={anchorLabel}>
                    <MapPin size={13} />
                    <span>{anchorLabel}</span>
                    <button
                      type="button"
                      className="radius-anchor-clear"
                      title="Tắt lọc bán kính"
                      aria-label="Tắt lọc bán kính"
                      onClick={() => onToggleRadius(false)}
                    >
                      <X size={12} />
                    </button>
                  </div>

                  <div className="radius-slider-block">
                    <div className="radius-slider-head">
                      <label htmlFor="filter-radius">Phạm vi bán kính</label>
                      <strong className="radius-km-badge">{radius} km</strong>
                    </div>
                    <input
                      id="filter-radius"
                      className="radius-range-input"
                      type="range"
                      min="1"
                      max="20"
                      value={radius}
                      onChange={e => onRadiusChange(e.target.value)}
                    />
                    <div className="radius-preset-row">
                      {RADIUS_PRESETS.map(km => (
                        <button
                          key={km}
                          type="button"
                          className={`radius-preset-chip${radius === km ? ' active' : ''}`}
                          onClick={() => onRadiusChange(km)}
                        >
                          {km} km
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>
            <Options title="Loại phòng" options={ROOM_TYPE_OPTIONS} value={get('roomType')} onChange={roomType => change({ roomType })} />
            <RangeFilter title="Khoảng giá (VNĐ)" field="price" presets={PRICE_PRESETS} params={draft} change={change} />
            <RangeFilter title="Diện tích (m²)" field="area" presets={AREA_PRESETS} params={draft} change={change} />
            <Options title="Số người ở" options={CAPACITY_OPTIONS} value={get('minCapacity')} onChange={minCapacity => change({ minCapacity })} />
            <Options title="Tầng" options={FLOOR_OPTIONS} value={floor?.value ?? 'custom'} onChange={value => {
              const option = FLOOR_OPTIONS.find(item => item.value === value)!;
              change({ floorMin: option.min, floorMax: option.max });
            }} />
            <label className="filter-verified">
              <BadgeCheck size={19} /> Chủ trọ đã xác thực eKYC
              <input type="checkbox" role="switch" checked={get('verifiedOnly') === 'true'}
                onChange={e => change({ verifiedOnly: e.target.checked ? 'true' : '' })} />
            </label>
            <Options title="Đánh giá tối thiểu" options={RATING_OPTIONS} value={get('minRating')} onChange={minRating => change({ minRating })} />
            {amenities.length > 0 && (
              <section className="filter-section">
                <h3>Tiện ích</h3>
                {(expanded ? amenities : amenities.slice(0, 8)).map(item => (
                  <label key={item.id} className="amenity-checkbox-label">
                    <input type="checkbox" checked={selected.includes(String(item.id))}
                      onChange={() => change({ amenityIds: toggleAmenity(selected, String(item.id)) })} />
                    {item.amenityName}
                  </label>
                ))}
                {amenities.length > 8 && (
                  <button type="button" className="filter-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Thu gọn' : 'Xem thêm'} <ChevronDown size={15} />
                  </button>
                )}
              </section>
            )}
          </div>
          <div className="filter-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setDraft(new URLSearchParams()); setPlaceQuery(''); onClear(); }}>Xóa lọc</button>
            <button type="submit" className="btn btn-primary btn-sm">Áp dụng ({count})</button>
          </div>
        </form>
      </aside>
    </>
  );
}
