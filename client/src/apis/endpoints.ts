// Production serves the UI and backend through the same reverse proxy.
export const API_URL = import.meta.env.PROD
  ? '/api'
  : (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').replace(/\/+$/, '');
export const BACKEND_URL = API_URL.replace(/\/api$/, '');
