import { useEffect, useState } from 'react';
import api from '../apis/axiosClient';
import { useAuth } from '../store/AuthContext';

export function useRoomFavorites() {
  const { user, showToast } = useAuth();
  const [favorites, setFavorites] = useState<Set<number>>(new Set());

  const fetchFavorites = async () => {
    if (!user || user.role !== 'TENANT') return;
    try {
      const res = await api.get('/favorites');
      const favIds = new Set<number>(res.data.map((r: any) => r.id));
      setFavorites(favIds);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, [user]);

  const handleToggleFavorite = async (roomId: number, e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Vui lòng đăng nhập để lưu yêu thích', 'warning');
      return;
    }
    if (user.role !== 'TENANT') {
      showToast('Chỉ tài khoản Người thuê mới dùng được tính năng này', 'warning');
      return;
    }

    const isFav = favorites.has(roomId);
    try {
      if (isFav) {
        await api.delete(`/favorites/${roomId}`);
        setFavorites(prev => {
          const next = new Set(prev);
          next.delete(roomId);
          return next;
        });
        showToast('Đã xóa khỏi danh sách yêu thích', 'success');
      } else {
        await api.post(`/favorites/${roomId}`);
        setFavorites(prev => {
          const next = new Set(prev);
          next.add(roomId);
          return next;
        });
        showToast('Đã lưu vào danh sách yêu thích', 'success');
      }
    } catch (err) {
      showToast('Có lỗi xảy ra', 'error');
    }
  };

  return { favorites, handleToggleFavorite };
}
