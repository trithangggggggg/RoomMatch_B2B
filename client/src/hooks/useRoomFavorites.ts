import { useMutation, useMutationState, useQuery } from '@tanstack/react-query';
import api from '../apis/axiosClient';
import { queryClient, queryKeys } from '../apis/queryClient';
import type { Listing } from '../components/ListingCard';
import { useAuth } from '../store/AuthContext';

type FavoriteRoom = Listing & { ratingCount: number; ratingAverage: number };
type Toggle = { roomId: number; remove: boolean };

export function useRoomFavorites() {
  const { user, showToast } = useAuth();
  const enabled = user?.role === 'TENANT';
  const queryKey = [...queryKeys.favorites, user?.id];
  const query = useQuery({
    queryKey,
    enabled,
    queryFn: ({ signal }) => api.get<FavoriteRoom[]>('/favorites', { signal }).then(r => r.data),
  });

  // Overlay pending changes on the last server snapshot. Failed changes drop
  // out independently, so rollback cannot undo a different room's toggle.
  const pending = useMutationState({
    filters: { mutationKey: queryKey, status: 'pending' },
    select: mutation => mutation.state.variables as Toggle,
  });
  const rooms = enabled ? query.data ?? [] : [];
  const favorites = new Set(rooms.map(room => room.id));
  for (const { roomId, remove } of pending) {
    if (remove) favorites.delete(roomId);
    else favorites.add(roomId);
  }

  const toggle = useMutation({
    mutationKey: queryKey,
    mutationFn: ({ roomId, remove }: Toggle) => remove
      ? api.delete(`/favorites/${roomId}`)
      : api.post(`/favorites/${roomId}`),
    onSuccess: async (_, { remove }) => {
      await queryClient.invalidateQueries({ queryKey });
      showToast(remove ? 'Đã xóa khỏi danh sách yêu thích' : 'Đã lưu vào danh sách yêu thích', 'success');
    },
    onError: () => showToast('Có lỗi xảy ra', 'error'),
  });

  const handleToggleFavorite = (roomId: number, event: React.MouseEvent) => {
    event.preventDefault();
    if (!user) return showToast('Vui lòng đăng nhập để lưu yêu thích', 'warning');
    if (!enabled) return showToast('Chỉ tài khoản Người thuê mới dùng được tính năng này', 'warning');
    if (pending.some(item => item.roomId === roomId)) return;
    toggle.mutate({ roomId, remove: favorites.has(roomId) });
  };

  return {
    favorites, handleToggleFavorite,
    favoriteRooms: rooms.filter(room => favorites.has(room.id)),
    loading: query.isLoading, isError: query.isError,
  };
}
