import { createElement, useEffect, useSyncExternalStore } from 'react';
import L, { type LatLngBoundsExpression } from 'leaflet';
import { TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './MapStyles.css';

export const VIETNAM_BOUNDS: LatLngBoundsExpression = [[8.18, 102.14], [23.39, 109.47]];
const bounds = L.latLngBounds(VIETNAM_BOUNDS);

export function isInVietnam(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && bounds.contains([lat, lng]);
}

export const MAP_ZOOM_CONFIG = {
  search: { default: 13, min: 11, max: 17 },
  detail: { default: 15, min: 13, max: 17 },
  picker: { default: 15, min: 10, max: 18 },
} as const;

export function mapOptions(mode: keyof typeof MAP_ZOOM_CONFIG) {
  const zoom = MAP_ZOOM_CONFIG[mode];
  return {
    zoom: zoom.default,
    minZoom: zoom.min,
    maxZoom: zoom.max,
    maxBounds: VIETNAM_BOUNDS,
    maxBoundsViscosity: 0.9,
    scrollWheelZoom: mode === 'search',
  };
}

// Esri World Street Map (free public tiles, no API key, no Referer blocking, works reliably across Vietnam ISPs)
const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const attribution = 'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Source: Esri, HERE, Garmin, OpenStreetMap contributors';

function observeTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function useIsDarkTheme() {
  return useSyncExternalStore(observeTheme, () => document.documentElement.dataset.theme === 'dark');
}

export function CartoTiles() {
  return createElement(TileLayer, { url: TILE_URL, attribution, maxZoom: 19 });
}

export function MapResizeHandler() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      if (container.clientWidth && container.clientHeight) map.invalidateSize({ pan: false });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export const getGoogleMapsViewUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;

export const getGoogleMapsDirectionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;

export function formatShortPrice(price: number) {
  if (price >= 1_000_000) return `${(price / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
  if (price >= 1_000) return `${Math.round(price / 1_000)}k`;
  return `${price}đ`;
}

export const detailPin = L.divIcon({
  className: 'rm-detail-pin',
  html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  popupAnchor: [0, -22],
});
