import { roomImageSrc, roomMediaUrl, isRoomVideo, roomPoster } from '../apis/roomMedia';
import React, { useState, useEffect, useRef } from 'react';
import './RoomImageSlider.css';

function Slide({ src, alt, width }: { src: string; alt: string; width: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={loaded ? '' : 'skeleton-box'} style={{ width, height: '100%', flexShrink: 0 }}>
      <img src={src} alt={alt} loading="lazy" decoding="async"
        onLoad={() => setLoaded(true)} onError={() => setLoaded(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: loaded ? 1 : 0 }} />
    </div>
  );
}

interface RoomImageSliderProps {
  images: any[];
}

export const RoomImageSlider: React.FC<RoomImageSliderProps> = ({ images }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!images || images.length <= 1) return;
    
    // Tự động chuyển ảnh sau mỗi 3 giây
    const interval = setInterval(() => {
      setIsTransitioning(true);
      setActiveIndex(prev => prev + 1);
    }, 3000); 
    
    return () => clearInterval(interval);
  }, [images]);

  // Xử lý vòng lặp (nhảy về 0 không có transition khi đến ảnh clone cuối cùng)
  useEffect(() => {
    if (!images || images.length <= 1) return;
    
    if (activeIndex === images.length) {
      timeoutRef.current = setTimeout(() => {
        setIsTransitioning(false); 
        setActiveIndex(0); 
      }, 500); // 500ms phải bằng với thời gian transition bên CSS hoặc inline
    }
    
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [activeIndex, images]);

  if (!images || images.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-muted)' }}>
        Không có ảnh
      </div>
    );
  }


  if (images.length === 1) {
    const raw = images[0].imageUrl;
    const src = isRoomVideo(raw) ? roomMediaUrl(roomPoster(raw)) : roomImageSrc(raw, 'card');
    return <Slide key={src} src={src} alt="Ảnh phòng" width="100%" />;
  }

  // Clone ảnh đầu tiên để tạo hiệu ứng cuộn vô hạn mượt mà
  const displayImages = [...images, images[0]];
  const trackWidth = displayImages.length * 100; 
  const imgWidth = 100 / displayImages.length; 

  return (
    <div className="room-image-slider-container">
      <div 
        className="room-image-slider-track"
        style={{ 
          width: `${trackWidth}%`,
          transform: `translateX(-${activeIndex * imgWidth}%)`,
          transition: isTransitioning ? 'transform 0.5s ease-in-out' : 'none'
        }}
      >
        {displayImages.map((img, idx) => (
          <Slide key={img.imageUrl + idx}
            src={isRoomVideo(img.imageUrl) ? roomMediaUrl(roomPoster(img.imageUrl)) : roomImageSrc(img.imageUrl, 'card')} 
            alt={idx === images.length ? '' : `Ảnh phòng ${idx + 1}`} 
            width={`${imgWidth}%`}
          />
        ))}
      </div>
    </div>
  );
};
