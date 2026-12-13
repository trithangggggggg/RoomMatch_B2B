import { BACKEND_ORIGIN } from '../apis/axiosClient';
import { roomPoster } from '../apis/roomMedia';
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';

// Custom Map Marker Icon for Rooms
const roomIconHtml = `
  <div style="background-color: var(--primary); color: white; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
  </div>
`;

const roomIcon = L.divIcon({
  html: roomIconHtml,
  className: 'custom-room-icon',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -30]
});

// Fix default icon for the search center marker
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

interface RoomMapDisplayProps {
  rooms: any[];
  centerLat: number;
  centerLng: number;
  radius: number;
  onCenterChange?: (lat: number, lng: number) => void;
}

// Component to handle map center changes
const MapEffect = ({ centerLat, centerLng, onCenterChange }: any) => {
  const map = useMap();

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  
  useEffect(() => {
    map.setView([centerLat, centerLng], map.getZoom());
  }, [centerLat, centerLng, map]);

  useEffect(() => {
    if (onCenterChange) {
      const onMoveEnd = () => {
        const center = map.getCenter();
        onCenterChange(center.lat, center.lng);
      };
      map.on('moveend', onMoveEnd);
      return () => {
        map.off('moveend', onMoveEnd);
      };
    }
  }, [map, onCenterChange]);

  return null;
};

export const RoomMapDisplay: React.FC<RoomMapDisplayProps> = ({ rooms, centerLat, centerLng, radius, onCenterChange }) => {
  
  const formatPrice = (price: number) => {
    if (price >= 1000000) {
      return (price / 1000000).toFixed(1).replace('.0', '') + ' triệu';
    }
    return price.toLocaleString('vi-VN') + 'đ';
  };

  const getImageUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${BACKEND_ORIGIN}${url}`;
  };

  return (
    <div style={{ height: '100%', width: '100%', borderRadius: '12px', overflow: 'hidden', position: 'relative' }}>
      <MapContainer 
        center={[centerLat, centerLng]} 
        zoom={13} 
        style={{ height: '100%', width: '100%', zIndex: 1 }}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        
        <MapEffect centerLat={centerLat} centerLng={centerLng} onCenterChange={onCenterChange} />

        {/* User Search Center Marker */}
        <Marker position={[centerLat, centerLng]} icon={DefaultIcon} zIndexOffset={1000}>
          <Popup>
            <div style={{ textAlign: 'center' }}>
              <strong>Vị trí tìm kiếm</strong>
              <div style={{ color: 'var(--text-muted)' }}>Bán kính {radius}km</div>
            </div>
          </Popup>
        </Marker>

        {rooms.map(room => {
          if (!room.latitude || !room.longitude) return null;
          
          const coverImage = room.images?.find((img: any) => img.isCover)?.imageUrl || room.images?.[0]?.imageUrl;
          
          return (
            <Marker 
              key={room.id} 
              position={[room.latitude, room.longitude]}
              icon={roomIcon}
            >
              <Popup className="room-popup">
                <div style={{ width: '220px' }}>
                  {coverImage ? (
                    <img 
                      src={getImageUrl(roomPoster(coverImage))} 
                      alt={room.roomName} 
                      style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px 8px 0 0', margin: '-14px -20px 10px -20px', maxWidth: 'calc(100% + 40px)' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '120px', backgroundColor: '#e2e8f0', borderRadius: '8px 8px 0 0', margin: '-14px -20px 10px -20px', maxWidth: 'calc(100% + 40px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ color: '#94a3b8' }}>No Image</span>
                    </div>
                  )}
                  
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', lineHeight: '1.4' }}>
                    <Link to={`/rooms/${room.id}`} style={{ color: 'var(--text-heading)', textDecoration: 'none' }}>
                      {room.roomName}
                    </Link>
                  </h4>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                    {formatPrice(room.price)}/tháng
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    <MapPin size={12} />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{room.address}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      
      {/* Target icon overlaid on map to indicate drag center */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 2,
        opacity: 0.5,
        display: onCenterChange ? 'block' : 'none'
      }}>
        <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
          <circle cx="20" cy="20" r="2" fill="var(--primary)" />
          <circle cx="20" cy="20" r="15" fill="none" stroke="var(--primary)" strokeWidth="1" strokeDasharray="4 4" />
          <path d="M20 0 L20 10 M20 30 L20 40 M0 20 L10 20 M30 20 L40 20" stroke="var(--primary)" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
};
