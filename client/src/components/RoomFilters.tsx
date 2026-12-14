import { useEffect, useState } from 'react';
import { BadgeCheck, ChevronDown, LocateFixed, MapPin, Navigation, Search, SlidersHorizontal, X } from 'lucide-react';
import { roomTypeLabels } from '../types/roomType';
import {
  AREA_PRESETS, CAPACITY_OPTIONS, FLOOR_OPTIONS, PRICE_PRESETS, QUICK_LOCATIONS,
  RATING_OPTIONS, ROOM_TYPE_OPTIONS, updateParams,
} from '../constants/roomFilters';

interface Amenity { id: number; amenityName: string }
type Changes = Record<string, string>;
type Chip = { label: string; clear: Changes };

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

export function ActiveFilters({ params, amenities, onClear, onApply }: FilterProps) {
  const chips = activeFilters(params, amenities);
  return (
    <div className="active-search-filters">
      {chips.map(({ label, clear }, index) => (
        <button key={index} aria-label={'Bỏ bộ lọc ' + label} onClick={() => onApply(updateParams(params, clear))}>
          <span>{label}</span><X size={14} />
        </button>
      ))}
      {chips.length >= 2 && <button className="clear-all" onClick={onClear}>Xóa tất cả</button>}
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
  onStartPinning: () => void;
}

export function RoomFilters({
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
  onStartPinning,
}: SidebarProps) {
  const [draft, setDraft] = useState(params);
  const [expanded, setExpanded] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const change = (changes: Changes) => setDraft(current => updateParams(current, changes));
  const get = (key: string) => draft.get(key) ?? '';
  const count = activeFilters(draft, amenities).length;
  const selected = amenityIds(draft);
  const floor = FLOOR_OPTIONS.find(option => option.min === get('floorMin') && option.max === get('floorMax'));

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open, onClose]);

  return (
    <>
      {open && <div className="filter-backdrop" onClick={onClose} />}
      <aside id="room-filters" className={`sidebar-filter${open ? ' filter-open' : ''}`}>
        <div className="filter-heading">
          <h2><SlidersHorizontal size={17} /> Bộ lọc tìm kiếm</h2>
          <button type="button" className="filter-close btn btn-outline btn-sm" onClick={onClose}>Đóng</button>
        </div>
        <form onSubmit={e => { e.preventDefault(); onApply(updateParams(draft, { search: get('search').trim() })); }}>
          <div className="filter-fields">
            <section className="filter-section">
              <h3><label htmlFor="filter-search">Tìm kiếm</label></h3>
              <input type="search" className="input-control" id="filter-search" placeholder="Địa chỉ, từ khóa..."
                value={get('search')} onChange={e => change({ search: e.target.value })} />
              <div className="room-filter-options">
                {QUICK_LOCATIONS.map(location => (
                  <button type="button" key={location} className="filter-chip" aria-pressed={get('search') === location}
                    onClick={() => change({ search: location })}>{location}</button>
                ))}
              </div>
            </section>
            <section className="filter-section radius-filter-box">
              <label className="filter-verified radius-toggle">
                <Navigation size={16} /> Tìm quanh vị trí (Bán kính)
                <input
                  type="checkbox"
                  role="switch"
                  checked={radiusEnabled}
                  onChange={e => onToggleRadius(e.target.checked)}
                />
              </label>

              <div className="radius-place-row">
                <input
                  type="text"
                  className="input-control"
                  placeholder="VD: ĐH Bách Khoa, Keangnam..."
                  aria-label="Nhập địa điểm muốn kiểm tra bán kính"
                  value={placeQuery}
                  onChange={e => setPlaceQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (placeQuery.trim()) void onLocateAddress(placeQuery.trim());
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={geocodingPlace || !placeQuery.trim()}
                  onClick={() => { if (placeQuery.trim()) void onLocateAddress(placeQuery.trim()); }}
                >
                  <Search size={14} /> {geocodingPlace ? '...' : 'Đi tới'}
                </button>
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
                  <MapPin size={13} /> {isPinning ? 'Đang chọn trên map' : 'Ghim bản đồ'}
                </button>
              </div>

              {radiusEnabled && (
                <div className="radius-active-meta">
                  <div className="radius-anchor-label" title={anchorLabel}>
                    <MapPin size={13} /> <span>{anchorLabel}</span>
                  </div>
                  <div className="radius-slider-row">
                    <label htmlFor="filter-radius">Phạm vi</label>
                    <input
                      id="filter-radius"
                      type="range"
                      min="1"
                      max="20"
                      value={radius}
                      onChange={e => onRadiusChange(e.target.value)}
                    />
                    <strong>{radius} km</strong>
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
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setDraft(new URLSearchParams()); onClear(); }}>Xóa lọc</button>
            <button type="submit" className="btn btn-primary btn-sm">Áp dụng ({count})</button>
          </div>
        </form>
      </aside>
    </>
  );
}
