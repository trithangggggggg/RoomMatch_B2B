import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,          // Giữ nguyên dữ liệu cache suốt phiên, chỉ load lại khi F5 hoặc sau thao tác ghi
      gcTime: Infinity,             // Không tự xóa cache trong RAM khi chuyển trang / bấm Quay lại
      refetchOnMount: false,        // Bấm Quay lại không gọi lại DB nếu đã có cache
      refetchOnWindowFocus: false,  // Tránh gọi lại API khi đổi tab trình duyệt
      refetchOnReconnect: false,    // Không tự gọi lại API khi mạng kết nối lại
      retry: 1,
    },
  },
});

export const queryKeys = {
  homepageConfig: ['homepage-config'] as const,
  concierge: ['concierge-requests'] as const,
  amenities: ['amenities'] as const,
  featuredRooms: ['rooms', 'featured'] as const,
  roomsList: (filterKey: string) => ['rooms', 'list', filterKey] as const,
  roomDetail: (id: string | number) => ['rooms', 'detail', String(id)] as const,
  roomReviews: (id: string | number) => ['reviews', 'room', String(id)] as const,
  favorites: ['favorites'] as const,
  adminDashboard: ['admin', 'dashboard', 'summary'] as const,
};

// All writes go through axiosClient, including uploads and moderation actions.
export function invalidateAfterWrite(url: string) {
  const path = url.split('?')[0].replace(/^\/(admin|v1)\//, '/');
  const resource = path.split('/')[1];
  const invalidate = (queryKey: readonly string[]) => void queryClient.invalidateQueries({ queryKey });
  const portal = (name: string) => invalidate(['portal', name]);

  if (['rooms', 'rental-requests', 'contracts', 'users', 'reports', 'reviews', 'amenities', 'ekyc', 'invoices'].includes(resource)) {
    invalidate(queryKeys.adminDashboard);
  }
  if (resource === 'homepage-config') {
    invalidate(queryKeys.homepageConfig);
    invalidate(queryKeys.featuredRooms);
  }
  if (resource === 'concierge-requests' || path === '/public/concierge-requests') {
    invalidate(queryKeys.concierge);
    invalidate(queryKeys.adminDashboard);
  }
  if (resource === 'amenities') invalidate(queryKeys.amenities);
  if (resource === 'users') portal('users');
  if (resource === 'blacklist' || resource === 'users') portal('blacklist');
  if (['invoices','reviews','rental-requests','users'].includes(resource) || path.includes('/leakage-alerts/')) {
    portal('reputation');
    portal('users');
    invalidate(['rooms']);
  }
  if (resource === 'reviews') {
    const roomId = path.match(/^\/reviews\/room\/(\d+)$/)?.[1];
    if (roomId) {
      invalidate(queryKeys.roomReviews(roomId));
      invalidate(queryKeys.roomDetail(roomId));
      invalidate(['rooms', 'list']);
      invalidate(queryKeys.featuredRooms);
    } else {
      invalidate(['reviews']);
      invalidate(['rooms']);
    }
    portal('rooms');
    invalidate(queryKeys.favorites);
    portal('contracts');
  }
  if (['invoices', 'contracts', 'rental-requests'].includes(resource)) portal('invoices');
  if (['invoices', 'contracts', 'rental-requests'].includes(resource)) {
    portal('contracts');
    portal('requests');
  }
  if (['rooms', 'contracts', 'rental-requests', 'reports', 'amenities', 'users', 'invoices'].includes(resource)) {
    invalidate(['rooms']);
    portal('rooms');
    invalidate(queryKeys.favorites);
  }
}
