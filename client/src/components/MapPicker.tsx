import React, { useEffect, useState, useRef, useCallback } from 'react';
import { MapContainer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Search, MapPin, Navigation, Loader, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../store/AuthContext';

import {
  CartoTiles, detailPin, getGoogleMapsViewUrl, isInVietnam, mapOptions, MapResizeHandler,
} from './map/mapConfig';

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

  return position === null ? null : <Marker position={position} icon={detailPin} title="Vị trí đã chọn" />;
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
  const [position, setPosition] = useState<L.LatLng | null>(() =>
    isInVietnam(latitude, longitude) ? L.latLng(latitude, longitude) : null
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

  // A map click moves the pin without flying. External updates, GPS and search also move the camera.
  const lastSelection = useRef(position);
  useEffect(() => {
    if (!isInVietnam(latitude, longitude)) {
      lastSelection.current = null;
      setPosition(null);
      setFlyTarget(null);
      return;
    }
    const next = L.latLng(latitude, longitude);
    if (lastSelection.current?.equals(next)) return;
    lastSelection.current = next;
    setPosition(next);
    setFlyTarget(next);
  }, [latitude, longitude]);

  const selectPosition = (next: L.LatLng, fly: boolean) => {
    if (!isInVietnam(next.lat, next.lng)) {
      showToast('Vui lòng chọn một vị trí trong phạm vi bản đồ Việt Nam.', 'warning');
      return;
    }
    lastSelection.current = next;
    setPosition(next);
    setResolvedAddress('');
    if (fly) setFlyTarget(next);
    onChange(next.lat, next.lng);
  };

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
        setSearchResults(data.filter(item => isInVietnam(Number(item.lat), Number(item.lon))));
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
    selectPosition(newPos, true);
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
        selectPosition(newPos, true);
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
      <div className="map-picker-map-container rm-map-shell">
        <MapContainer
          center={position || [21.0285, 105.8542]}
          {...mapOptions('picker')}
        >
          <CartoTiles />
          <MapResizeHandler />
          <LocationMarker position={position} setPosition={next => selectPosition(next, false)} />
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
          Click để ghim vị trí · Dùng nút +/− để thu phóng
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
            <span>{position.lat.toFixed(6)}, {position.lng.toFixed(6)}</span>
            <a href={getGoogleMapsViewUrl(position.lat, position.lng)} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} /> Kiểm tra trên Google Maps
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
