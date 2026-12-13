import React from 'react';
import { useRoomFavorites } from '../../hooks/useRoomFavorites';
import { ListingGridSkeleton } from '../../components/skeleton/ListingCardSkeleton';
import { MapPin, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoomImageSlider } from '../../components/RoomImageSlider';

export const TenantFavorites: React.FC = () => {
  const { favoriteRooms, loading, isError, handleToggleFavorite } = useRoomFavorites();

  const formatPrice = (p: number) => {
    if (p >= 1000000) {
      return (p / 1000000).toFixed(1).replace('.0', '') + ' triệu/tháng';
    }
    return p.toLocaleString('vi-VN') + ' đ/tháng';
  };

  if (loading) {
    return <div className="room-grid" style={{ marginTop: 0 }}><ListingGridSkeleton /></div>;
  }

  if (isError && !favoriteRooms.length) return <p>Không thể tải danh sách phòng yêu thích</p>;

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
                  onClick={(e) => handleToggleFavorite(room.id, e)}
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

