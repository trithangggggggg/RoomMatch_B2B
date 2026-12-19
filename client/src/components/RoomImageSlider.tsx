import { useEffect, useRef, useState } from 'react';
import { roomImageSrc, roomMediaUrl, isRoomVideo, roomPoster } from '../apis/roomMedia';
import './RoomImageSlider.css';

interface Photo {
  imageUrl: string;
  isCover?: boolean;
}

export function RoomImageSlider({ images = [] }: { images?: Photo[] }) {
  const photos = [...(images ?? [])].sort((a, b) => Number(!!b.isCover) - Number(!!a.isCover));
  const sources = photos.map(({ imageUrl }) => isRoomVideo(imageUrl)
    ? roomMediaUrl(roomPoster(imageUrl)) : roomImageSrc(imageUrl, 'card')).filter(Boolean);
  return <Carousel key={sources.join('|')} sources={sources} />;
}

function Carousel({ sources }: { sources: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [nextReady, setNextReady] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const available = sources.filter(src => !failed.includes(src));
  const current = available[index % available.length];
  const next = available[(index + 1) % available.length];

  useEffect(() => {
    if (!root.current || sources.length < 2) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const sync = () => {
      const active = inView && !document.hidden && !motion.matches;
      setVisible(active);
      if (!active) setNextReady(false);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(root.current);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [sources.length]);

  useEffect(() => {
    if (!visible || !nextReady || available.length < 2) return;
    const timer = window.setTimeout(() => {
      setIndex(i => (i + 1) % available.length);
      setNextReady(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [visible, nextReady, available.length]);

  if (!current) return <div className="room-image-slider-container">Không có ảnh</div>;

  return (
    <div ref={root} className={`room-image-slider-container${ready ? '' : ' skeleton-box'}`}>
      <img key={current} src={current} loading="lazy" decoding="async" alt="Ảnh phòng"
        onLoad={() => setReady(true)} onError={() => setFailed(prev => [...prev, current])} />
      {visible && ready && next !== current &&
        <img key={next} src={next} alt="" decoding="async" fetchPriority="low" aria-hidden="true"
          onLoad={() => setNextReady(true)}
          onError={() => { setNextReady(false); setFailed(prev => [...prev, next]); }} />}
    </div>
  );
}
