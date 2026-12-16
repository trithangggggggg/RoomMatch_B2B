import { roomTypeLabels } from '../types/roomType';

export const QUICK_LOCATIONS = ['Hà Nội', 'Cầu Giấy', 'Đống Đa', 'Thanh Xuân', 'Hai Bà Trưng', 'Ba Đình', 'TP.HCM'];

export const PRICE_PRESETS = [
  { label: 'Dưới 2 triệu', min: '', max: '2000000' },
  { label: '2 – 3.5 triệu', min: '2000000', max: '3500000' },
  { label: '3.5 – 5 triệu', min: '3500000', max: '5000000' },
  { label: 'Trên 5 triệu', min: '5000000', max: '' },
];

export const AREA_PRESETS = [
  { label: 'Dưới 20 m²', min: '', max: '20' },
  { label: '20 – 30 m²', min: '20', max: '30' },
  { label: 'Trên 30 m²', min: '30', max: '' },
];

const all = { label: 'Tất cả', value: '' };

export const ROOM_TYPE_OPTIONS = [all, ...Object.entries(roomTypeLabels).map(([value, label]) => ({ value, label }))];
export const CAPACITY_OPTIONS = [all, ...['1', '2', '3', '4'].map(value => ({ value, label: `${value}+ người` }))];

export const FLOOR_OPTIONS = [
  { ...all, min: '', max: '' },
  { label: 'Tầng trệt (Tầng 1)', value: 'ground', min: '1', max: '1' },
  { label: 'Tầng cao (2+)', value: 'upper', min: '2', max: '' },
];

export const RATING_OPTIONS = [all, { label: 'Từ 4★', value: '4' }, { label: 'Từ 4.5★', value: '4.5' }];

export const SORT_OPTIONS = [
  { label: 'Đề xuất', sortBy: 'ranked', direction: 'DESC' },
  { label: 'Mới nhất', sortBy: 'createdAt', direction: 'DESC' },
  { label: 'Giá thấp → cao', sortBy: 'price', direction: 'ASC' },
  { label: 'Giá cao → thấp', sortBy: 'price', direction: 'DESC' },
  { label: 'Diện tích lớn → nhỏ', sortBy: 'area', direction: 'DESC' },
];

export function updateParams(params: URLSearchParams, changes: Record<string, string>) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  next.delete('page');
  return next;
}
