import { memo, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Crosshair, ExternalLink, LocateFixed, MapPin, X } from 'lucide-react';
import { roomMediaUrl, roomPoster } from '../apis/roomMedia';
import {
  CartoTiles, formatShortPrice, getGoogleMapsViewUrl, isInVietnam,
  MAP_ZOOM_CONFIG, mapOptions, MapResizeHandler,
} from './map/mapConfig';

interface RoomMapDisplayProps {
  rooms: MapRoom[];
  loading?: boolean;
  centerLat: number;
  centerLng: number;
  radius: number;
  radiusEnabled: boolean;
  anchorLabel: string;
  isPinning: boolean;
  locating: boolean;
  onPinLocation: (lat: number, lng: number) => void;
  onTogglePinning: () => void;
  onUseCurrentLocation: () => void;
}

interface MapRoom {
  id: number;
  latitude: number;
  longitude: number;
  price: number;
  roomName: string;
  landlordContactUnlocked?: boolean;
  address: string;
  images?: { imageUrl: string; isCover: boolean }[];
}

const centerIcon = L.divIcon({
  className: 'rm-search-center-dot',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function moved(center: L.LatLng, lat: number, lng: number) {
  return Math.abs(center.lat - lat) > 0.0005 || Math.abs(center.lng - lng) > 0.0005;
}

function MapController({
  centerLat,
  centerLng,
  radiusEnabled,
  isPinning,
  onPinLocation,
}: {
  centerLat: number;
  centerLng: number;
  radiusEnabled: boolean;
  isPinning: boolean;
  onPinLocation: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (radiusEnabled && moved(map.getCenter(), centerLat, centerLng)) {
      map.flyTo([centerLat, centerLng], Math.max(map.getZoom(), MAP_ZOOM_CONFIG.search.default), {
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        duration: 0.55,
      });
    }
  }, [map, centerLat, centerLng, radiusEnabled]);

  useMapEvents({
    click(event) {
      if (!isPinning) return;
      onPinLocation(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

const RoomMarker = memo(function RoomMarker({ room }: { room: MapRoom }) {
  const [selected, setSelected] = useState(false);
  const icon = useMemo(() => L.divIcon({
    className: 'rm-price-marker',
    html: `<span class="rm-price-pill${selected ? ' is-active' : ''}">${formatShortPrice(Number(room.price))}</span>`,
    iconSize: [64, 30],
    iconAnchor: [32, 34],
    popupAnchor: [0, -32],
  }), [room.price, selected]);
  const cover = room.images?.find(image => image.isCover) ?? room.images?.[0];
  return (
    <Marker
      position={[room.latitude, room.longitude]}
      title={`${room.roomName} · ${formatShortPrice(room.price)}`}
      icon={icon}
      riseOnHover
      riseOffset={1500}
      zIndexOffset={selected ? 2000 : 0}
      eventHandlers={{ popupopen: () => setSelected(true), popupclose: () => setSelected(false) }}
    >
      <Popup className="rm-map-popup" minWidth={244} maxWidth={244} autoPanPadding={[12, 14]}>
        <div className="rm-popup-cover">
          {cover?.imageUrl
            ? <img src={roomMediaUrl(roomPoster(cover.imageUrl))} alt={room.roomName} decoding="async" />
            : <MapPin size={32} />}
          <strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong>
        </div>
        <div className="rm-popup-body">
          <strong>{room.roomName}</strong>
          <div className="rm-popup-address">
            <MapPin size={14} /><span title={room.address}>{room.address}</span>
          </div>
          <div className="rm-popup-actions">
            <Link className="rm-primary" to={`/rooms/${room.id}`}>Xem chi tiết</Link>
            {room.landlordContactUnlocked ? <a href={getGoogleMapsViewUrl(room.latitude, room.longitude)} target="_blank" rel="noopener noreferrer">
              Google Maps <ExternalLink size={13} />
            </a> : <small>Vị trí gần đúng</small>}
          </div>
        </div>
      </Popup>
    </Marker>
  );
});

// Group by screen distance so labels separate naturally as the user zooms.
function RoomPins({ rooms }: { rooms: MapRoom[] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const groups = useMemo(() => {
    const cells = new Map<string, MapRoom[]>();
    for (const room of rooms) {
      const point = map.project([room.latitude, room.longitude], zoom);
      const x = Math.floor(point.x / 70);
      const y = Math.floor(point.y / 42);
      let group: MapRoom[] | undefined;
      for (let dx = -1; dx <= 1 && !group; dx++) {
        for (let dy = -1; dy <= 1 && !group; dy++) {
          const nearby = cells.get(`${x + dx}:${y + dy}`);
          if (!nearby) continue;
          const anchor = map.project([nearby[0].latitude, nearby[0].longitude], zoom);
          if (Math.abs(point.x - anchor.x) < 70 && Math.abs(point.y - anchor.y) < 42) group = nearby;
        }
      }
      if (group) group.push(room);
      else cells.set(`${x}:${y}`, [room]);
    }
    return [...cells.values()];
  }, [rooms, map, zoom]);

  return groups.map(group => {
    const first = group[0];
    if (group.length === 1) return <RoomMarker key={first.id} room={first} />;
    const position: L.LatLngTuple = [first.latitude, first.longitude];
    const canZoom = zoom < map.getMaxZoom() &&
      group.some(r => r.latitude !== first.latitude || r.longitude !== first.longitude);
    const title = `${group.length} phòng · ${canZoom ? 'Phóng to' : 'Xem danh sách'}`;
    return (
      <Marker key={`group-${first.id}`} position={position} title={title} alt={title}
        icon={L.divIcon({ className: 'rm-cluster', html: String(group.length), iconSize: [38, 38], iconAnchor: [19, 36] })}
        eventHandlers={canZoom ? { click: () => map.setView(position, Math.min(zoom + 2, map.getMaxZoom())) } : {}}>
        {!canZoom && <Popup><div className="rm-cluster-list">
          {group.map(room => <Link key={room.id} to={`/rooms/${room.id}`}>{room.roomName} · {formatShortPrice(room.price)}</Link>)}
        </div></Popup>}
      </Marker>
    );
  });
}

export const RoomMapDisplay: React.FC<RoomMapDisplayProps> = ({
  rooms,
  loading,
  centerLat,
  centerLng,
  radius,
  radiusEnabled,
  anchorLabel,
  isPinning,
  locating,
  onPinLocation,
  onTogglePinning,
  onUseCurrentLocation,
}) => {
  const mapRef = useRef<L.Map>(null);
  const center: L.LatLngTuple = [centerLat, centerLng];
  const validRooms = useMemo(() => rooms.filter(room => isInVietnam(room.latitude, room.longitude)), [rooms]);

  function recenter() {
    const map = mapRef.current;
    if (!map) return;
    map.closePopup();
    map.flyTo(center, MAP_ZOOM_CONFIG.search.default, {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      duration: 0.5,
    });
  }

  return (
    <div className={`rm-map-shell${isPinning ? ' is-pinning' : ''}`}>
      <MapContainer ref={mapRef} center={center} {...mapOptions('search')}>
        <CartoTiles />
        <MapResizeHandler />
        <MapController
          centerLat={centerLat}
          centerLng={centerLng}
          radiusEnabled={radiusEnabled}
          isPinning={isPinning}
          onPinLocation={onPinLocation}
        />
        {radiusEnabled && (
          <>
            <Circle center={center} radius={radius * 1000} interactive={false}
              pathOptions={{ color: 'var(--primary)', fillOpacity: 0.08, weight: 1.5, dashArray: '6 6' }} />
            <Marker position={center} icon={centerIcon} interactive={false} keyboard={false} />
          </>
        )}
        <RoomPins rooms={validRooms} />
      </MapContainer>

      {isPinning ? (
        <div className="rm-map-pin-banner" role="status">
          <span><MapPin size={14} /> Nhấp vào vị trí trên bản đồ để ghim tâm bán kính</span>
          <button type="button" onClick={onTogglePinning} aria-label="Hủy ghim vị trí"><X size={14} /> Hủy</button>
        </div>
      ) : (
        <span className="rm-map-zoom-badge" title={anchorLabel}>
          {loading ? `Đang tải bản đồ · ${validRooms.length} phòng` : radiusEnabled
            ? `${validRooms.length} phòng · ${radius} km quanh ${anchorLabel}`
            : `${validRooms.length} phòng hiển thị trên bản đồ`}
        </span>
      )}

      <div className="rm-map-floating-actions">
        <button type="button" onClick={onUseCurrentLocation} disabled={locating}>
          <LocateFixed size={15} /> {locating ? 'Đang định vị...' : 'Vị trí của tôi'}
        </button>
        <button type="button" className={isPinning ? 'rm-primary' : undefined} onClick={onTogglePinning}>
          <MapPin size={15} /> {isPinning ? 'Đang ghim...' : 'Ghim vị trí'}
        </button>
        {radiusEnabled && (
          <button type="button" onClick={recenter}><Crosshair size={15} /> Về tâm</button>
        )}
        <a className="rm-primary" href={getGoogleMapsViewUrl(centerLat, centerLng)} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} /> Google Maps
        </a>
      </div>
    </div>
  );
};
