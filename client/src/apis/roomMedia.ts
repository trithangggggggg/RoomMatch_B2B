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

export function isRoomVideo(url: string) {
  return url.includes('/video/upload/') || /\.(mp4|webm)(?:[?#]|$)/i.test(url);
}

export function roomPoster(url: string) {
  return url.includes('/video/upload/') ? url.replace(/\.[^./?#]+(?=[?#]|$)/, '.jpg') : url;
}

export async function uploadRoomFile(roomId: number, file: File, cover: boolean) {
  const data = new FormData();
  data.append('file', file);
  data.append('isCover', String(cover));
  await api.post(`/rooms/${roomId}/images`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
}

