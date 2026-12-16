import { useEffect, useMemo, useRef, useState } from 'react';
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
  rooms: any[];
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

function RoomMarker({ room }: { room: MapRoom }) {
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
}

export const RoomMapDisplay: React.FC<RoomMapDisplayProps> = ({
  rooms,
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
  const validRooms: MapRoom[] = rooms.filter(room => isInVietnam(room.latitude, room.longitude));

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
        {validRooms.map(room => <RoomMarker key={room.id} room={room} />)}
      </MapContainer>

      {isPinning ? (
        <div className="rm-map-pin-banner" role="status">
          <span><MapPin size={14} /> Nhấp vào vị trí trên bản đồ để ghim tâm bán kính</span>
          <button type="button" onClick={onTogglePinning} aria-label="Hủy ghim vị trí"><X size={14} /> Hủy</button>
        </div>
      ) : (
        <span className="rm-map-zoom-badge" title={anchorLabel}>
          {radiusEnabled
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
