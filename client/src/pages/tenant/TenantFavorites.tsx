import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { MapPin, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { RoomImageSlider } from '../../components/RoomImageSlider';

interface Room {
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  images: Array<{ id: number; imageUrl: string; isCover: boolean }>;
  ratingAverage: number;
  ratingCount: number;
}

export const TenantFavorites: React.FC = () => {
  const { showToast } = useAuth();
  const [favoriteRooms, setFavoriteRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavorites = async () => {
    try {
      const res = await api.get('/favorites');
      setFavoriteRooms(res.data);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách phòng yêu thích', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  const handleUnfavorite = async (roomId: number, e: React.MouseEvent) => {
    e.preventDefault();
    try {
      await api.delete(`/favorites/${roomId}`);
      setFavoriteRooms(prev => prev.filter(r => r.id !== roomId));
      showToast('Đã xóa khỏi danh sách yêu thích', 'success');
    } catch (err) {
      showToast('Có lỗi xảy ra', 'error');
    }
  };

  const formatPrice = (p: number) => {
    if (p >= 1000000) {
      return (p / 1000000).toFixed(1).replace('.0', '') + ' triệu/tháng';
    }
    return p.toLocaleString('vi-VN') + ' đ/tháng';
  };

  if (loading) {
    return <div style={{ color: 'var(--text-muted)' }}>Đang tải danh sách...</div>;
  }

  return (
    <div>
      <div className="portal-title-row">
        <h2>Phòng trọ yêu thích</h2>
      </div>

      {favoriteRooms.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Bạn chưa lưu phòng trọ yêu thích nào. <Link to="/rooms">Tìm kiếm phòng trọ ngay.</Link>
        </div>
      ) : (
        <div className="room-grid" style={{ marginTop: 0 }}>
          {favoriteRooms.map(room => {
            return (
              <div key={room.id} className="card">
                <Link to={`/rooms/${room.id}`} className="card-img-container" style={{ display: 'block', color: 'inherit' }}>
                  <RoomImageSlider images={room.images} />
                  <span className="card-badge badge-displaying">Đang hiển thị</span>
                </Link>
                  
                <button 
                  onClick={(e) => handleUnfavorite(room.id, e)} 
                  className="card-favorite-btn active"
                >
                  <Heart size={16} fill="var(--danger)" />
                </button>

                <div className="card-body">
                  <div className="card-price">{formatPrice(room.price)}</div>
                  <h3 className="card-title">
                    <Link to={`/rooms/${room.id}`}>{room.roomName}</Link>
                  </h3>
                  <div className="card-address">
                    <MapPin size={14} /> {room.address}
                  </div>
                  
                  <div className="card-specs">
                    <span>📐 {room.area} m²</span>
                    {room.ratingCount > 0 ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '2px', color: 'var(--warning)' }}>
                        ⭐ {room.ratingAverage.toFixed(1)} ({room.ratingCount})
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Chưa đánh giá</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

