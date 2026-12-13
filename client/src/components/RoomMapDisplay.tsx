import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Popup, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Crosshair, ExternalLink, MapPin } from 'lucide-react';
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
  onCenterChange?: (lat: number, lng: number) => void;
}

interface MapRoom {
  id: number;
  latitude: number;
  longitude: number;
  price: number;
  roomName: string;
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

function MapEffect({ centerLat, centerLng, onCenterChange }: Omit<RoomMapDisplayProps, 'rooms' | 'radius'>) {
  const map = useMap();
  const reportCenter = useEffectEvent(() => {
    const center = map.getCenter();
    if (moved(center, centerLat, centerLng)) onCenterChange?.(center.lat, center.lng);
  });

  useEffect(() => {
    if (moved(map.getCenter(), centerLat, centerLng)) {
      map.setView([centerLat, centerLng], map.getZoom(), { animate: true });
    }

    // Only user drags should trigger a search. Ignore popup auto-pan, resize and setView.
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => reportCenter(), 300);
    };
    const cancel = () => {
      clearTimeout(timer);
      map.off('moveend', schedule);
    };
    // Wait for inertia to finish before reading the final center.
    const afterDrag = () => map.once('moveend', schedule);
    map.on('dragstart', cancel);
    map.on('dragend', afterDrag);
    return () => {
      cancel();
      map.off('dragstart', cancel);
      map.off('dragend', afterDrag);
    };
  }, [map, centerLat, centerLng]);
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
            <a href={getGoogleMapsViewUrl(room.latitude, room.longitude)} target="_blank" rel="noopener noreferrer">
              Google Maps <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export const RoomMapDisplay: React.FC<RoomMapDisplayProps> = ({ rooms, centerLat, centerLng, radius, onCenterChange }) => {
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
    <div className="rm-map-shell">
      <MapContainer ref={mapRef} center={center} {...mapOptions('search')}>
        <CartoTiles />
        <MapResizeHandler />
        <MapEffect centerLat={centerLat} centerLng={centerLng} onCenterChange={onCenterChange} />
        <Circle center={center} radius={radius * 1000} interactive={false}
          pathOptions={{ color: 'var(--primary)', fillOpacity: 0.08, weight: 1.5, dashArray: '6 6' }} />
        <Marker position={center} icon={centerIcon} interactive={false} keyboard={false} />
        {validRooms.map(room => <RoomMarker key={room.id} room={room} />)}
      </MapContainer>
      <span className="rm-map-zoom-badge">{validRooms.length} phòng trong bán kính {radius} km</span>
      <div className="rm-map-floating-actions">
        <button type="button" onClick={recenter}><Crosshair size={15} /> Về tâm tìm kiếm</button>
        <a className="rm-primary" href={getGoogleMapsViewUrl(centerLat, centerLng)} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} /> Mở khu vực trên Google Maps
        </a>
      </div>
    </div>
  );
};
