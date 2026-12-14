import { useQuery } from '@tanstack/react-query';
import api from './axiosClient';
import { queryKeys } from './queryClient';

const districts = [
  { name: 'Cầu Giấy', city: 'Hà Nội', image: '/home/cau-giay.jpg' }, { name: 'Bình Thạnh', city: 'TP. Hồ Chí Minh', image: '/home/binh-thanh.jpg' },
  { name: 'Hải Châu', city: 'Đà Nẵng', image: '/home/hai-chau.jpg' }, { name: 'Quận 7', city: 'TP. Hồ Chí Minh', image: '/home/quan-7.jpg' }, { name: 'Thủ Đức', city: 'TP. Hồ Chí Minh', image: '/home/thu-duc.jpg' },
];
const benefits = [
  { icon: 'House', title: 'Đa dạng lựa chọn', detail: 'Phòng trọ, nhà trọ, căn hộ mini' },
  { icon: 'ShieldCheck', title: 'Thông tin minh bạch', detail: 'Xem ảnh thật và chi phí thuê' },
  { icon: 'Zap', title: 'Liên hệ trực tiếp', detail: 'Kết nối nhanh với chủ trọ' },
  { icon: 'Heart', title: 'Lưu tin yêu thích', detail: 'Dễ dàng theo dõi và so sánh' },
];
const steps = [
  { icon: 'Search', title: 'Tìm phòng phù hợp', detail: 'Lọc theo khu vực, giá tiền và loại phòng bạn muốn.' },
  { icon: 'Phone', title: 'Liên hệ chủ trọ', detail: 'Trao đổi trực tiếp để xem phòng và thống nhất giá thuê.' },
  { icon: 'FileCheck', title: 'Ký hợp đồng và dọn vào ở', detail: 'Hoàn tất thủ tục và bắt đầu cuộc sống mới.' },
];
const needs = [
  { icon: 'Building2', text: 'Phòng đơn', query: 'roomType=SINGLE' }, { icon: 'BedDouble', text: 'Căn hộ mini', query: 'roomType=APARTMENT' },
  { icon: 'House', text: 'Nhà nguyên căn', query: 'roomType=HOUSE' }, { icon: 'Users', text: 'Phòng đôi', query: 'roomType=DOUBLE' },
  { icon: 'GraduationCap', text: 'Ký túc xá', query: 'roomType=DORM' }, { icon: 'TramFront', text: 'Gần bến xe', query: 'search=bến+xe' },
  { icon: 'Maximize2', text: 'Từ 25 m²', query: 'areaMin=25' }, { icon: 'Wallet', text: 'Đến 3 triệu', query: 'priceMax=3000000' },
];

const photos = ['/home/sunlit-room.jpg', 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1280&q=80', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1280&q=80'];

export const DEFAULT_HOMEPAGE_CONFIG = {
  hero: {
    badge: '', title: 'Tìm phòng trọ phù hợp', emphasis: 'với bạn',
    detail: 'Khám phá phòng trọ, nhà trọ, căn hộ mini trên toàn quốc.\nTìm kiếm nhanh chóng, thông tin rõ ràng, liên hệ trực tiếp.',
    photos, showSearch: true, cta: 'Tìm kiếm',
  },
  featuredRoomIds: [] as number[],
  featured: { enabled: true, title: 'Phòng trọ nổi bật', cta: 'Xem thêm' },
  benefits: { enabled: true, items: benefits },
  districts: { enabled: true, title: 'Khu vực được quan tâm', cta: 'Xem tất cả', items: districts },
  steps: { enabled: true, title: 'Thuê phòng dễ dàng chỉ với 3 bước', items: steps },
  needs: { enabled: true, title: 'Tìm theo nhu cầu', cta: 'Xem tất cả', items: needs },
  postBanner: { enabled: true, title: 'Bạn có phòng trống?', detail: 'Đăng tin để người thuê tìm thấy phòng của bạn.', cta: 'Đăng phòng ngay', image: '/home/chair.jpg', to: 'post' },
  campusBanner: { enabled: true, title: 'Tìm trọ gần trường,\nđi học thuận tiện hơn', detail: 'Khám phá phòng trọ quanh khu đại học.', cta: 'Khám phá ngay', image: '/home/campus.jpg', to: '/rooms?search=Đại+học' },
  audience: { enabled: true, items: [
    {title:'Dành cho người thuê',image:'/home/tenant.jpg',to:'/rooms',items:['Tìm phòng nhanh theo nhu cầu','Thông tin rõ ràng, hình ảnh thực tế','Liên hệ trực tiếp với chủ trọ','Lưu và so sánh phòng yêu thích']},
          {title:'Dành cho chủ trọ',image:'/home/landlord.jpg',to:'post',items:['Đăng tin cho thuê dễ dàng','Tiếp nhận lịch xem phòng','Quản lý hợp đồng và hóa đơn','Theo dõi tình trạng phòng']},
  ] },
  mobile: { enabled: true, title: 'Trải nghiệm RoomMatch\nmọi lúc, mọi nơi', image: '/home/mobile.jpg', cta: 'Sao chép liên kết' },
  verifyService: {
    enabled: true, badge: 'Dịch vụ độc quyền RoomMatch', title: 'Bạn có phòng cần kiểm chứng trước khi thuê?',
    detail: 'Ngại ảnh mạng khác xa thực tế, lo mất cọc oan hoặc không có thời gian đi xem trực tiếp? Hãy để lại thông tin — chúng tôi sẽ thay bạn đi kiểm chứng tận nơi và gửi báo cáo trung thực.',
    items: ['Đến tận phòng quay video thực tế, kiểm tra điện nước & nội thất', 'Xác minh thông tin chủ trọ, an ninh khu vực và điều khoản cọc', 'Phản hồi nhanh trong ngày qua Zalo / SĐT trước khi bạn chuyển cọc'],
    formTitle: 'Để lại thông tin phòng cần kiểm chứng', cta: 'Nhờ RoomMatch đi kiểm chứng',
  },
  faqs: { enabled: true, title: 'Cẩm nang thuê phòng', items: [
    { question: 'Tiền thuê mỗi tháng gồm những khoản nào?', answer: 'Kiểm tra giá thuê, tiền điện, nước, internet, vệ sinh và gửi xe trong chi tiết phòng.' },
    { question: 'Nên kiểm tra gì khi đến xem phòng?', answer: 'Thử vòi nước, ổ cắm, khóa cửa và kiểm tra ánh sáng, thông gió, lối ra vào.' },
  ] },
  contact: { hotline: '0333 743 206', email: 'thangvibecode22@gmail.com', zalo: '', address: 'Hà Nội, Việt Nam' },
};
export type HomepageConfig = typeof DEFAULT_HOMEPAGE_CONFIG;

// Only accept fields and value types present in the default schema.
function merge(base: unknown, input: unknown, key = ''): unknown {
  if (key === 'featuredRoomIds') return Array.isArray(input)
    ? [...new Set(input.filter(n => Number.isSafeInteger(n) && n > 0))].slice(0, 6) : [];
  if (Array.isArray(base)) {
    if (!Array.isArray(input) || !input.length) return base;
    return input.map((item, i) => merge(base[i] ?? base[0], item, key));
  }
  if (base && typeof base === 'object') {
    if (!input || typeof input !== 'object') return base;
    return Object.fromEntries(Object.entries(base).map(([k,v]) =>
      [k, merge(v, (input as Record<string, unknown>)[k], k)]));
  }
  if (typeof input !== typeof base) return base;
  if (typeof input === 'string') {
    if (key === 'to' && input !== 'post' && !/^\/(?![\/\\])/.test(input)) return base;
    if (['image','photos'].includes(key) && !/^(https?:\/\/|\/(?!\/))/i.test(input)) return base;
  }
  return input;
}

export const normalizeConfig = (value: unknown) => merge(DEFAULT_HOMEPAGE_CONFIG, value) as HomepageConfig;

export function useHomepageConfig() {
  const preview = location.pathname === '/' && location.search === '?preview=1';
  return useQuery({
    queryKey: preview ? [...queryKeys.homepageConfig, 'preview'] : queryKeys.homepageConfig,
    queryFn: async () => {
      if (preview) {
        if (window.parent !== window) return DEFAULT_HOMEPAGE_CONFIG;
        const draft = sessionStorage.getItem('homepage-preview');
        if (draft) return normalizeConfig(JSON.parse(draft));
      }
      return normalizeConfig((await api.get('/public/homepage-config')).data);
    },
    refetchOnMount: true,
  });
}
