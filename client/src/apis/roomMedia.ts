import api from './axiosClient';

export function roomMediaUrl(path: string) {
  if (!path) return '';
  const origin = new URL(api.defaults.baseURL || '/', window.location.origin).origin;
  try {
    const url = new URL(path, origin);
    if (url.hostname === 'res.cloudinary.com') url.protocol = 'https:';
    return url.href;
  } catch {
    return '';
  }
}

export type RoomImagePreset = 'thumb' | 'card' | 'gallery' | 'zoom';

const CLOUDINARY_PRESETS: Record<RoomImagePreset, string> = {
  thumb: 'f_auto,q_auto:good,w_320,c_limit',
  card: 'f_auto,q_auto:eco,w_640,c_limit',
  gallery: 'f_auto,q_auto:best,w_1440,c_limit',
  zoom: 'f_auto,q_auto:best,w_2200,c_limit',
};

export function roomImageSrc(path: string, preset: RoomImagePreset = 'gallery') {
  const full = roomMediaUrl(path);
  if (!full || isRoomVideo(full)) return full;
  const url = new URL(full);
  if (url.hostname === 'images.unsplash.com' && (preset === 'card' || preset === 'thumb')) {
    const width = preset === 'thumb' ? 320 : 640;
    url.searchParams.set('w', String(Math.min(Number(url.searchParams.get('w')) || width, width)));
    url.searchParams.set('q', '72');
    url.searchParams.set('auto', 'format');
    return url.href;
  }
  // Inject Cloudinary auto-format & quality transforms when serving from res.cloudinary.com
  const marker = '/image/upload/';
  const idx = full.indexOf(marker);
  if (idx !== -1 && full.includes('res.cloudinary.com')) {
    const after = full.slice(idx + marker.length);
    // Avoid double-transform if URL already starts with transform flags (e.g. f_auto, w_, q_, c_)
    if (!/^(?:f_|q_|w_|h_|c_|dpr_)/.test(after)) {
      return `${full.slice(0, idx + marker.length)}${CLOUDINARY_PRESETS[preset]}/${after}`;
    }
  }
  return full;
}

export function isRoomVideo(url: string) {
  return url.includes('/video/upload/') || /\.(mp4|webm)(?:[?#]|$)/i.test(url);
}

export function roomPoster(url: string) {
  if (!url) return '';
  if (url.includes('/video/upload/')) {
    return url.replace(/\.[^./?#]+(?=[?#]|$)/, '.jpg');
  }
  return roomImageSrc(url, 'thumb');
}

export async function uploadRoomFile(roomId: number, file: File, cover: boolean) {
  const data = new FormData();
  data.append('file', file);
  data.append('isCover', String(cover));
  await api.post(`/rooms/${roomId}/images`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
}

