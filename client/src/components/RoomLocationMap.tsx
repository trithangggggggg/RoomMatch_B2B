import { useEffect } from 'react';
import { ExternalLink, Navigation } from 'lucide-react';
import { Circle, MapContainer, Marker, Popup, useMap } from 'react-leaflet';
import {
  CartoTiles, detailPin, getGoogleMapsDirectionsUrl, getGoogleMapsViewUrl,
  mapOptions, MapResizeHandler,
} from './map/mapConfig';

export interface LocationProps {
  latitude: number;
  longitude: number;
  roomName: string;
  address: string;
  approximate?: boolean;
}

function SyncLocation({ latitude, longitude }: Pick<LocationProps, 'latitude' | 'longitude'>) {
  const map = useMap();
  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom(), { animate: false });
  }, [map, latitude, longitude]);
  return null;
}

export default function RoomLocationMap({ latitude, longitude, roomName, address, approximate }: LocationProps) {
  const viewUrl = getGoogleMapsViewUrl(latitude, longitude);
  return (
    <div className="rm-map-shell">
      <MapContainer key={String(approximate)} center={[latitude, longitude]} {...mapOptions('detail')} zoom={approximate ? 14 : 15}>
        <CartoTiles />
        <MapResizeHandler />
        <SyncLocation latitude={latitude} longitude={longitude} />
        {approximate ? (
          <Circle center={[latitude, longitude]} radius={800} pathOptions={{ color: '#07866f', weight: 2 }} />
        ) : <Marker icon={detailPin} position={[latitude, longitude]} title={roomName}>
          <Popup className="rm-map-popup" maxWidth={248}>
            <div className="rm-popup-body rm-location-info">
              <strong>{roomName}</strong>
              <span>{address}</span>
              <a href={viewUrl} target="_blank" rel="noopener noreferrer">Google Maps <ExternalLink size={13} /></a>
            </div>
          </Popup>
        </Marker>}
      </MapContainer>
      <span className="rm-map-zoom-badge">Dùng nút +/− để thu phóng</span>
      {!approximate && <div className="rm-map-floating-actions">
        <a href={getGoogleMapsDirectionsUrl(latitude, longitude)} target="_blank" rel="noopener noreferrer">
          <Navigation size={15} /> Chỉ đường
        </a>
        <a className="rm-primary" href={viewUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} /> Xem trên Google Maps
        </a>
      </div>}
    </div>
  );
}
