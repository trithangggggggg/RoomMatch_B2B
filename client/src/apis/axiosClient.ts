import { invalidateAfterWrite, queryClient } from './queryClient';
import axios, { type AxiosRequestConfig } from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';
const BACKEND_ORIGIN = API_URL.replace(/\/api\/?$/, '');

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

// Single-flight refresh queue to avoid concurrent 401 refresh storms
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Thêm JWT token vào request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Xử lý refresh token khi response lỗi 401 (hàng đợi single-flight)
api.interceptors.response.use(
  (response) => {
    const { method, url } = response.config;
    if (url && method && ['post', 'put', 'patch', 'delete'].includes(method)) {
      invalidateAfterWrite(url);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/')
    ) {
      const sessionToken = localStorage.getItem('accessToken');
      if (!sessionToken || originalRequest.headers?.Authorization !== `Bearer ${sessionToken}`) {
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (newToken: string) => {
              if (originalRequest.headers) {
                originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
              }
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      isRefreshing = true;
      try {
        const res = await api.post('/auth/refresh', {}, { timeout: 15000 });
        if (localStorage.getItem('accessToken') !== sessionToken) {
          throw new Error('Session changed during refresh');
        }
        const accessToken = res.data?.accessToken || res.data?.token;
        if (res.status === 200 && accessToken) {
          localStorage.setItem('accessToken', accessToken);
          localStorage.removeItem('refreshToken');
          processQueue(null, accessToken);
          if (originalRequest.headers) {
            originalRequest.headers['Authorization'] = `Bearer ${accessToken}`;
          }
          return api(originalRequest);
        }
        throw new Error('Invalid refresh response');
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Network errors, throttling and server outages are not evidence of expiry.
        if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401 &&
            localStorage.getItem('accessToken') === sessionToken) {
          queryClient.clear();
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          window.location.replace('/login?expired=true');
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export { API_URL, BACKEND_ORIGIN };
export default api;
