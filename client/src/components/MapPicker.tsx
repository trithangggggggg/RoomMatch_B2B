import React, { useEffect, useState, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Search, MapPin, Navigation, Loader, X } from 'lucide-react';
import { useAuth } from '../store/AuthContext';

// Fix leaflet marker icon issue in React
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

interface MapPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  onAddressSuggestion?: (address: string) => void;
}

interface GeoResult {
  display_name: string;
  lat: string;
  lon: string;
}

// Sub-component to handle click events on the map
const LocationMarker = ({
  position,
  setPosition,
}: {
  position: L.LatLng | null;
  setPosition: (pos: L.LatLng) => void;
}) => {
  useMapEvents({
    click(e) {
      setPosition(e.latlng);
    },
  });

  return position === null ? null : <Marker position={position} />;
};

// Sub-component to fly the map to a specific position
const FlyToPosition = ({ position }: { position: L.LatLng | null }) => {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.flyTo(position, 16, { duration: 1.2 });
    }
  }, [position, map]);
  return null;
};

export const MapPicker: React.FC<MapPickerProps> = ({
  latitude,
  longitude,
  onChange,
  onAddressSuggestion,
}) => {
  const { showToast } = useAuth();
  const [position, setPosition] = useState<L.LatLng | null>(
    latitude && longitude
      ? new L.LatLng(latitude, longitude)
      : new L.LatLng(21.0285, 105.8542)
  );
  const [flyTarget, setFlyTarget] = useState<L.LatLng | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeoResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Reverse geocoding state
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  // My location state
  const [isLocating, setIsLocating] = useState(false);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Propagate position changes to parent
  useEffect(() => {
    if (position) {
      // Only call onChange if it differs from the current props to prevent loops
      if (position.lat !== latitude || position.lng !== longitude) {
        onChange(position.lat, position.lng);
      }
    }
  }, [position]);

  // Respond to position changes from parent (e.g. Geocoding from outside)
  useEffect(() => {
    if (latitude !== undefined && longitude !== undefined) {
      if (!position || position.lat !== latitude || position.lng !== longitude) {
        const newPos = new L.LatLng(latitude, longitude);
        setPosition(newPos);
        setFlyTarget(newPos);
      }
    }
  }, [latitude, longitude]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reverse geocode when position changes (debounced)
  useEffect(() => {
    if (!position) return;
    const timer = setTimeout(() => {
      reverseGeocode(position.lat, position.lng);
    }, 600);
    return () => clearTimeout(timer);
  }, [position]);

  // --- Geocoding: Search address → coordinates ---
  const searchAddress = useCallback(async (query: string) => {
    if (!query || query.trim().length < 3) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          query + ', Việt Nam'
        )}&limit=5&addressdetails=1&accept-language=vi&email=rikkei@example.com`
      );
      const data = await response.json();
      if (Array.isArray(data)) {
        setSearchResults(data);
        setShowResults(true);
      } else {
        setSearchResults([]);
        setShowResults(false);
      }
    } catch (err) {
      console.error('Geocoding failed:', err);
      setSearchResults([]);
      setShowResults(false);
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Debounced search on typing
  const handleSearchInput = (value: string) => {
    setSearchQuery(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      searchAddress(value);
    }, 500);
  };

  // Select a result from dropdown
  const handleSelectResult = (result: GeoResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    const newPos = new L.LatLng(lat, lng);
    setPosition(newPos);
    setFlyTarget(newPos);
    setSearchQuery(result.display_name);
    setShowResults(false);
    setResolvedAddress(result.display_name);

    if (onAddressSuggestion) {
      // Extract a concise address
      onAddressSuggestion(result.display_name);
    }
  };

  // Search on Enter key
  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchAddress(searchQuery);
    }
  };

  // --- Reverse Geocoding: Coordinates → address ---
  const reverseGeocode = async (lat: number, lng: number) => {
    setIsResolving(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=vi&email=rikkei@example.com`
      );
      const data = await response.json();
      if (data && data.display_name && !data.error) {
        setResolvedAddress(data.display_name);
      } else {
        setResolvedAddress('');
      }
    } catch (err) {
      console.error('Reverse geocoding failed:', err);
      setResolvedAddress('');
    } finally {
      setIsResolving(false);
    }
  };

  // --- My Location: Use browser GPS ---
  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt của bạn không hỗ trợ định vị GPS.', 'error');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newPos = new L.LatLng(pos.coords.latitude, pos.coords.longitude);
        setPosition(newPos);
        setFlyTarget(newPos);
        setIsLocating(false);
      },
      (err) => {
        console.error('Geolocation error:', err);
        showToast(
          'Không thể lấy vị trí hiện tại. Vui lòng cho phép truy cập vị trí trong trình duyệt.',
          'error'
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Handle position set from map click
  const handlePositionChange = (newPos: L.LatLng) => {
    setPosition(newPos);
    // Don't fly — the user clicked directly on the map
  };

  return (
    <div className="map-picker-wrapper">
      {/* Search Bar */}
      <div className="map-picker-search-container" ref={searchContainerRef}>
        <div className="map-picker-search-bar">
          <Search size={16} className="map-picker-search-icon" />
          <input
            type="text"
            className="map-picker-search-input"
            placeholder="Tìm địa chỉ trên bản đồ..."
            value={searchQuery}
            onChange={(e) => handleSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => {
              if (searchResults.length > 0) setShowResults(true);
            }}
          />
          {isSearching && (
            <Loader size={16} className="map-picker-spinner" />
          )}
          {searchQuery && !isSearching && (
            <button
              type="button"
              className="map-picker-clear-btn"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
                setShowResults(false);
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Search Results Dropdown */}
        {showResults && (
          <div className="map-picker-results-dropdown">
            {searchResults.length > 0 ? (
              searchResults.map((result, index) => (
                <button
                  key={index}
                  type="button"
                  className="map-picker-result-item"
                  onClick={() => handleSelectResult(result)}
                >
                  <MapPin size={14} className="map-picker-result-icon" />
                  <span className="map-picker-result-text">
                    {result.display_name}
                  </span>
                </button>
              ))
            ) : (
              <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Không tìm thấy địa chỉ cụ thể. Vui lòng tìm Tên Đường/Phường sau đó click ghim trên bản đồ.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Map */}
      <div className="map-picker-map-container">
        <MapContainer
          center={position || [21.0285, 105.8542]}
          zoom={13}
          style={{ height: '100%', width: '100%', zIndex: 1 }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          />
          <LocationMarker
            position={position}
            setPosition={handlePositionChange}
          />
          <FlyToPosition position={flyTarget} />
        </MapContainer>

        {/* My Location Button */}
        <button
          type="button"
          className="map-picker-locate-btn"
          onClick={handleMyLocation}
          disabled={isLocating}
          title="Dùng vị trí hiện tại của bạn"
        >
          {isLocating ? (
            <Loader size={18} className="map-picker-spinner" />
          ) : (
            <Navigation size={18} />
          )}
        </button>

        {/* Crosshair hint overlay */}
        <div className="map-picker-crosshair-hint">
          Click vào bản đồ để ghim vị trí
        </div>
      </div>

      {/* Info Footer */}
      <div className="map-picker-footer">
        {/* Resolved Address */}
        {isResolving ? (
          <div className="map-picker-address-line">
            <Loader size={13} className="map-picker-spinner" />
            <span>Đang tìm địa chỉ...</span>
          </div>
        ) : resolvedAddress ? (
          <div className="map-picker-address-line">
            <MapPin size={13} />
            <span>{resolvedAddress}</span>
            {onAddressSuggestion && (
              <button
                type="button"
                className="map-picker-use-address-btn"
                onClick={() => onAddressSuggestion(resolvedAddress)}
              >
                Dùng địa chỉ này
              </button>
            )}
          </div>
        ) : null}

        {/* Coordinates */}
        {position && (
          <div className="map-picker-coords">
            <span>📍 {position.lat.toFixed(6)}, {position.lng.toFixed(6)}</span>
          </div>
        )}
      </div>
    </div>
  );
};
