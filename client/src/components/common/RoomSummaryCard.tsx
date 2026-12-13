import React from 'react';
import { Link } from 'react-router-dom';

interface RoomInfo {
  id: number;
  roomName: string;
  price?: number;
  roomNumber?: string;
  floorNumber?: number;
  area?: number;
  address?: string;
}

interface RoomSummaryCardProps {
  room: RoomInfo;
  showLink?: boolean;
  style?: React.CSSProperties;
}

export const RoomSummaryCard: React.FC<RoomSummaryCardProps> = ({
  room,
  showLink = true,
  style
}) => {
  return (
    <div 
      style={{ 
        padding: '0.75rem', 
        backgroundColor: 'var(--bg-body)', 
        borderRadius: '8px', 
        border: '1px solid var(--border-light)',
        ...style 
      }}
    >
      {showLink ? (
        <Link to={`/rooms/${room.id}`} style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--primary)', textDecoration: 'none' }}>
          {room.roomName}
        </Link>
      ) : (
        <span style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-heading)' }}>
          {room.roomName}
        </span>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--text-main)' }}>
        <div>💵 <strong>Giá thuê:</strong> {room.price ? room.price.toLocaleString('vi-VN') + ' đ/tháng' : 'Chưa cập nhật'}</div>
        {room.roomNumber && <div>🚪 <strong>Số phòng:</strong> Phòng {room.roomNumber}</div>}
        {room.floorNumber && <div>🏢 <strong>Tầng:</strong> Tầng {room.floorNumber}</div>}
        {room.area && <div>📐 <strong>Diện tích:</strong> {room.area} m²</div>}
      </div>

      {room.address && (
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
          📍 <strong>Địa chỉ:</strong> {room.address}
        </div>
      )}
    </div>
  );
};
