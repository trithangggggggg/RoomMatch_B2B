import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Play,
  Images,
} from 'lucide-react';
import { isRoomVideo, roomImageSrc, roomMediaUrl, roomPoster } from '../../apis/roomMedia';
import './RoomMediaGallery.css';

export interface GalleryMediaItem {
  id: number;
  imageUrl: string;
  isCover?: boolean;
}

interface RoomMediaGalleryProps {
  images: GalleryMediaItem[];
  roomName: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

export const RoomMediaGallery: React.FC<RoomMediaGalleryProps> = ({ images, roomName }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Zoom & Pan state inside Lightbox
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Gesture refs
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const inlineSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const lightboxSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lbThumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Reset index when switching to another room
  useEffect(() => {
    const coverIdx = images.findIndex((i) => i.isCover);
    setActiveIdx(coverIdx >= 0 ? coverIdx : 0);
    setLightboxOpen(false);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [images]);

  const count = images.length;
  const safeIdx = count > 0 ? Math.min(activeIdx, count - 1) : 0;
  const activeItem = count > 0 ? images[safeIdx] : null;
  const activeRawUrl = activeItem ? roomMediaUrl(activeItem.imageUrl) : '';
  const activeIsVideo = isRoomVideo(activeRawUrl);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const goTo = useCallback(
    (nextIdx: number) => {
      if (count <= 1) return;
      const wrapped = ((nextIdx % count) + count) % count;
      setActiveIdx(wrapped);
      resetZoom();
    },
    [count, resetZoom]
  );

  const goPrev = useCallback(() => goTo(safeIdx - 1), [goTo, safeIdx]);
  const goNext = useCallback(() => goTo(safeIdx + 1), [goTo, safeIdx]);

  const clampZoom = (val: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(val.toFixed(2))));

  const handleZoomIn = useCallback(() => {
    setZoom((z) => clampZoom(z + 0.5));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => {
      const next = clampZoom(z - 0.5);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const toggleDoubleZoom = useCallback(() => {
    setZoom((z) => {
      if (z > 1.1) {
        setOffset({ x: 0, y: 0 });
        return 1;
      }
      return 2.2;
    });
  }, []);

  // Scroll active thumbnail into view
  useEffect(() => {
    thumbRefs.current[safeIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    if (lightboxOpen) {
      lbThumbRefs.current[safeIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [safeIdx, lightboxOpen]);

  // Lock body scroll & keyboard shortcuts when Lightbox is open
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        resetZoom();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (!activeIsVideo && (e.key === '+' || e.key === '=')) {
        handleZoomIn();
      } else if (!activeIsVideo && e.key === '-') {
        handleZoomOut();
      } else if (!activeIsVideo && e.key === '0') {
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, goPrev, goNext, handleZoomIn, handleZoomOut, resetZoom, activeIsVideo]);

  // Inline stage touch swipe (Mobile)
  const onInlineTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    inlineSwipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onInlineTouchEnd = (e: React.TouchEvent) => {
    if (!inlineSwipeRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - inlineSwipeRef.current.x;
    const dy = e.changedTouches[0].clientY - inlineSwipeRef.current.y;
    inlineSwipeRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  // Lightbox wheel zoom (Desktop)
  const onLightboxWheel = (e: React.WheelEvent) => {
    if (activeIsVideo) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setZoom((z) => {
      const next = clampZoom(z + delta);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  // Lightbox mouse drag pan (Desktop)
  const onStageMouseDown = (e: React.MouseEvent) => {
    if (activeIsVideo || zoom <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onStageMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({ x: dragStartRef.current.ox + dx, y: dragStartRef.current.oy + dy });
  };
  const onStageMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  // Lightbox touch gestures: pinch-to-zoom, pan when zoomed, swipe when 1x, double-tap zoom
  const getTouchDist = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

  const onLightboxTouchStart = (e: React.TouchEvent) => {
    if (activeIsVideo) return;
    if (e.touches.length === 2) {
      pinchStartRef.current = { dist: getTouchDist(e.touches[0], e.touches[1]), zoom };
      dragStartRef.current = null;
      lightboxSwipeRef.current = null;
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (zoom > 1) {
        dragStartRef.current = { x: t.clientX, y: t.clientY, ox: offset.x, oy: offset.y };
        setIsDragging(true);
      } else {
        lightboxSwipeRef.current = { x: t.clientX, y: t.clientY };
      }
    }
  };

  const onLightboxTouchMove = (e: React.TouchEvent) => {
    if (activeIsVideo) return;
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      const next = clampZoom(pinchStartRef.current.zoom * ratio);
      setZoom(next);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return;
    }
    if (e.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setOffset({ x: dragStartRef.current.ox + dx, y: dragStartRef.current.oy + dy });
    }
  };

  const onLightboxTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartRef.current && e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (isDragging) {
      setIsDragging(false);
      dragStartRef.current = null;
    }
    if (lightboxSwipeRef.current && e.changedTouches.length === 1 && zoom <= 1) {
      const dx = e.changedTouches[0].clientX - lightboxSwipeRef.current.x;
      const dy = e.changedTouches[0].clientY - lightboxSwipeRef.current.y;
      lightboxSwipeRef.current = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) goNext();
        else goPrev();
        return;
      }
      // Detect double-tap to zoom
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        const now = Date.now();
        if (now - lastTapRef.current < 280) {
          toggleDoubleZoom();
          lastTapRef.current = 0;
        } else {
          lastTapRef.current = now;
        }
      }
    }
  };

  if (count === 0) {
    return (
      <section className="rm-gallery rm-gallery--empty" aria-label="Hình ảnh phòng">
        <div className="rm-gallery-empty-box">
          <Images size={36} />
          <span>Phòng này chưa có hình ảnh</span>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className={`rm-gallery${count === 1 ? ' rm-gallery--single' : ''}`} aria-label="Hình ảnh phòng">
        <div
          className="rm-gallery-stage"
          onTouchStart={onInlineTouchStart}
          onTouchEnd={onInlineTouchEnd}
        >
          {activeIsVideo ? (
            <video
              key={activeRawUrl}
              src={activeRawUrl}
              className="rm-gallery-media"
              controls
              playsInline
              preload="metadata"
            />
          ) : (
            <img
              key={activeRawUrl}
              src={roomImageSrc(activeItem!.imageUrl, 'gallery')}
              alt={`${roomName} - Ảnh ${safeIdx + 1}`}
              className="rm-gallery-media rm-gallery-media--clickable"
              decoding="async"
              onClick={() => setLightboxOpen(true)}
            />
          )}

          {count > 1 && (
            <>
              <button
                type="button"
                className="rm-gallery-nav rm-gallery-nav--prev"
                onClick={goPrev}
                aria-label="Ảnh trước"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="rm-gallery-nav rm-gallery-nav--next"
                onClick={goNext}
                aria-label="Ảnh tiếp theo"
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}

          <div className="rm-gallery-overlay-bottom">
            <span className="rm-gallery-counter">
              {activeIsVideo && <Play size={12} fill="currentColor" />}
              {safeIdx + 1} / {count}
            </span>
            <button
              type="button"
              className="rm-gallery-expand-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="Xem toàn màn hình và phóng to"
            >
              <Maximize2 size={14} />
              <span>Phóng to</span>
            </button>
          </div>
        </div>

        {count > 1 && (
          <div className="rm-gallery-thumbs" role="tablist" aria-label="Danh sách hình ảnh phòng">
            {images.map((img, idx) => {
              const raw = roomMediaUrl(img.imageUrl);
              const isVid = isRoomVideo(raw);
              const isActive = idx === safeIdx;
              return (
                <button
                  key={img.id ?? idx}
                  ref={(el) => { thumbRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Xem ${isVid ? 'video' : 'ảnh'} ${idx + 1}`}
                  className={`rm-gallery-thumb${isActive ? ' is-active' : ''}`}
                  onClick={() => goTo(idx)}
                >
                  <img
                    src={isVid ? roomMediaUrl(roomPoster(img.imageUrl)) : roomImageSrc(img.imageUrl, 'thumb')}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  {isVid && (
                    <span className="rm-gallery-thumb-vid" aria-hidden="true">
                      <Play size={11} fill="currentColor" /> Video
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Fullscreen Lightbox with Zoom / Pan / Swipe */}
      {lightboxOpen && (
        <div
          className="rm-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem ảnh ${roomName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxOpen(false);
              resetZoom();
            }
          }}
        >
          <div className="rm-lightbox-topbar">
            <div className="rm-lightbox-meta">
              <span className="rm-lightbox-count">{safeIdx + 1} / {count}</span>
              <span className="rm-lightbox-title">{roomName}</span>
            </div>

            <div className="rm-lightbox-tools">
              {!activeIsVideo && (
                <>
                  <button
                    type="button"
                    className="rm-lb-btn"
                    onClick={handleZoomOut}
                    disabled={zoom <= MIN_ZOOM}
                    title="Thu nhỏ (-)"
                    aria-label="Thu nhỏ"
                  >
                    <ZoomOut size={17} />
                  </button>
                  <span className="rm-lb-zoom-val">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    className="rm-lb-btn"
                    onClick={handleZoomIn}
                    disabled={zoom >= MAX_ZOOM}
                    title="Phóng to (+)"
                    aria-label="Phóng to"
                  >
                    <ZoomIn size={17} />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      className="rm-lb-btn"
                      onClick={resetZoom}
                      title="Khôi phục 100% (0)"
                      aria-label="Khôi phục kích thước gốc"
                    >
                      <RotateCcw size={16} />
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                className="rm-lb-btn rm-lb-btn--close"
                onClick={() => {
                  setLightboxOpen(false);
                  resetZoom();
                }}
                title="Đóng (Esc)"
                aria-label="Đóng"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          <div
            className={`rm-lightbox-stage${zoom > 1 ? ' is-zoomed' : ''}${isDragging ? ' is-dragging' : ''}`}
            onWheel={onLightboxWheel}
            onMouseDown={onStageMouseDown}
            onMouseMove={onStageMouseMove}
            onMouseUp={onStageMouseUp}
            onMouseLeave={onStageMouseUp}
            onTouchStart={onLightboxTouchStart}
            onTouchMove={onLightboxTouchMove}
            onTouchEnd={onLightboxTouchEnd}
          >
            {activeIsVideo ? (
              <video
                key={activeRawUrl}
                src={activeRawUrl}
                className="rm-lightbox-video"
                controls
                autoPlay
                playsInline
              />
            ) : (
              <img
                key={activeRawUrl}
                src={roomImageSrc(activeItem!.imageUrl, 'zoom')}
                alt={`${roomName} - Ảnh ${safeIdx + 1}`}
                className="rm-lightbox-img"
                draggable={false}
                onDoubleClick={toggleDoubleZoom}
                style={{
                  transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                }}
              />
            )}

            {count > 1 && (
              <>
                <button
                  type="button"
                  className="rm-lb-nav rm-lb-nav--prev"
                  onClick={(e) => { e.stopPropagation(); goPrev(); }}
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  className="rm-lb-nav rm-lb-nav--next"
                  onClick={(e) => { e.stopPropagation(); goNext(); }}
                  aria-label="Ảnh tiếp theo"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}

            {!activeIsVideo && zoom === 1 && (
              <span className="rm-lightbox-hint">
                Nhấn đúp hoặc cuộn/chụm 2 ngón để phóng to
              </span>
            )}
          </div>

          {count > 1 && (
            <div className="rm-lightbox-strip">
              {images.map((img, idx) => {
                const raw = roomMediaUrl(img.imageUrl);
                const isVid = isRoomVideo(raw);
                const isActive = idx === safeIdx;
                return (
                  <button
                    key={img.id ?? idx}
                    ref={(el) => { lbThumbRefs.current[idx] = el; }}
                    type="button"
                    className={`rm-lb-thumb${isActive ? ' is-active' : ''}`}
                    onClick={() => goTo(idx)}
                    aria-label={`Chọn ${isVid ? 'video' : 'ảnh'} ${idx + 1}`}
                  >
                    <img
                      src={isVid ? roomMediaUrl(roomPoster(img.imageUrl)) : roomImageSrc(img.imageUrl, 'thumb')}
                      alt=""
                    />
                    {isVid && <span className="rm-lb-thumb-play"><Play size={10} fill="currentColor" /></span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </>
  );
};
