import { queryClient } from '../apis/queryClient';
import { roomDetailOptions } from '../apis/roomDetail';
import { Heart, MapPin, Maximize2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoomImageSlider } from './RoomImageSlider';
import { useAuth } from '../store/AuthContext';
import { TrustBadge } from './Reputation';

export interface Listing {
  landlordReputationScore?: number;
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  images: Array<{ id: number; imageUrl: string; isCover: boolean }>;
}

interface Props {
  room: Listing;
  saved: boolean;
  onSave: (roomId: number, event: React.MouseEvent) => void;
}

export function ListingCard({ room, saved, onSave }: Props) {
  const { user } = useAuth();
  const prefetch = () => {
    void queryClient.prefetchQuery(roomDetailOptions(room.id, user?.id));
    void import('../pages/RoomDetails');
  };

  return (
    <article className="listing-card">
      <button className="listing-save" aria-label={saved ? 'Bỏ lưu phòng' : 'Lưu phòng yêu thích'} aria-pressed={saved} onClick={event => onSave(room.id, event)}>
        <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <Link to={`/rooms/${room.id}`} className="listing-link" onMouseEnter={prefetch} onFocus={prefetch}>
        <TrustBadge score={room.landlordReputationScore} />
        <div className="listing-photo"><RoomImageSlider images={room.images} /></div>
        <div className="listing-copy">
          <strong>{room.price.toLocaleString('vi-VN')} đ/tháng</strong>
          <h3>{room.roomName}</h3>
          <div className="listing-meta">
            <span title={room.address}><MapPin size={14} />{room.address}</span>
            <span><Maximize2 size={14} />{room.area} m²</span>
          </div>
        </div>
      </Link>
    </article>
  );
}
