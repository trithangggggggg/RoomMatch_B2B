import { isInVietnam } from '../components/map/mapConfig';

export interface GeoPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'curated' | 'arcgis' | 'photon';
  score: number;
}

interface CuratedLandmark {
  name: string;
  address: string;
  lat: number;
  lng: number;
  aliases: string[];
}

/**
 * Danh mục các trường Đại học, Học viện, Bến xe, Khu văn phòng & Địa danh phổ biến tại Việt Nam
 * giúp gợi ý tức thì (0ms) và tránh tuyệt đối việc geocoder ngoại trả nhầm tỉnh/thành khác.
 */
const CURATED_LANDMARKS: CuratedLandmark[] = [
  // ================= HÀ NỘI =================
  {
    name: 'Trường Đại học Thương mại (TMU)',
    address: '79 Hồ Tùng Mậu, Mai Dịch, Cầu Giấy, Hà Nội',
    lat: 21.0373,
    lng: 105.7748,
    aliases: ['dai hoc thuong mai', 'dh thuong mai', 'tmu', '79 ho tung mau'],
  },
  {
    name: 'Đại học Quốc gia Hà Nội (VNU)',
    address: '144 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội',
    lat: 21.0368,
    lng: 105.7826,
    aliases: ['dai hoc quoc gia ha noi', 'dh quoc gia', 'dhqg', 'vnu', '144 xuan thuy'],
  },
  {
    name: 'Trường Đại học Sư phạm Hà Nội (HNUE)',
    address: '136 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội',
    lat: 21.0375,
    lng: 105.7845,
    aliases: ['dai hoc su pham ha noi', 'dh su pham', 'hnue', '136 xuan thuy'],
  },
  {
    name: 'Học viện Báo chí và Tuyên truyền (AJC)',
    address: '36 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội',
    lat: 21.0366,
    lng: 105.7885,
    aliases: ['hoc vien bao chi', 'bao chi tuyen truyen', 'ajc'],
  },
  {
    name: 'Đại học Bách khoa Hà Nội (HUST)',
    address: '1 Đại Cồ Việt, Bách Khoa, Hai Bà Trưng, Hà Nội',
    lat: 21.005,
    lng: 105.8433,
    aliases: ['dai hoc bach khoa ha noi', 'dh bach khoa', 'bach khoa ha noi', 'hust'],
  },
  {
    name: 'Trường Đại học Kinh tế Quốc dân (NEU)',
    address: '207 Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội',
    lat: 21.0002,
    lng: 105.8425,
    aliases: ['dai hoc kinh te quoc dan', 'dh kinh te quoc dan', 'ktqd', 'neu'],
  },
  {
    name: 'Trường Đại học Xây dựng Hà Nội (HUCE)',
    address: '55 Giải Phóng, Đồng Tâm, Hai Bà Trưng, Hà Nội',
    lat: 21.0033,
    lng: 105.8421,
    aliases: ['dai hoc xay dung', 'dh xay dung', 'huce', 'nuce'],
  },
  {
    name: 'Trường Đại học Ngoại thương (FTU Hà Nội)',
    address: '91 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội',
    lat: 21.0231,
    lng: 105.8054,
    aliases: ['dai hoc ngoai thuong', 'dh ngoai thuong', 'ftu', 'chua lang'],
  },
  {
    name: 'Học viện Ngoại giao (DAV)',
    address: '69 Chùa Láng, Láng Thượng, Đống Đa, Hà Nội',
    lat: 21.0221,
    lng: 105.8065,
    aliases: ['hoc vien ngoai giao', 'dav'],
  },
  {
    name: 'Trường Đại học Luật Hà Nội (HLU)',
    address: '87 Nguyễn Chí Thanh, Láng Hạ, Đống Đa, Hà Nội',
    lat: 21.0189,
    lng: 105.8091,
    aliases: ['dai hoc luat ha noi', 'dh luat', 'hlu'],
  },
  {
    name: 'Học viện Ngân hàng (BA)',
    address: '12 Chùa Bộc, Quang Trung, Đống Đa, Hà Nội',
    lat: 21.0085,
    lng: 105.8286,
    aliases: ['hoc vien ngan hang', 'hvnh', 'chua boc'],
  },
  {
    name: 'Trường Đại học Thủy lợi (TLU)',
    address: '175 Tây Sơn, Trung Liệt, Đống Đa, Hà Nội',
    lat: 21.0074,
    lng: 105.8247,
    aliases: ['dai hoc thuy loi', 'dh thuy loi', 'tlu'],
  },
  {
    name: 'Trường Đại học Công đoàn',
    address: '169 Tây Sơn, Quang Trung, Đống Đa, Hà Nội',
    lat: 21.0091,
    lng: 105.8256,
    aliases: ['dai hoc cong doan', 'dh cong doan'],
  },
  {
    name: 'Trường Đại học Công nghiệp Hà Nội (HaUI)',
    address: '298 Cầu Diễn, Minh Khai, Bắc Từ Liêm, Hà Nội',
    lat: 21.0537,
    lng: 105.7351,
    aliases: ['dai hoc cong nghiep ha noi', 'dh cong nghiep', 'dhcn', 'haui', 'nhon'],
  },
  {
    name: 'Học viện Tài chính (AOF)',
    address: '58 Lê Văn Hiến, Đức Thắng, Bắc Từ Liêm, Hà Nội',
    lat: 21.0772,
    lng: 105.7745,
    aliases: ['hoc vien tai chinh', 'hvtc', 'aof'],
  },
  {
    name: 'Trường Đại học Mỏ - Địa chất (HUMG)',
    address: '18 Phố Viên, Đức Thắng, Bắc Từ Liêm, Hà Nội',
    lat: 21.0721,
    lng: 105.7739,
    aliases: ['dai hoc mo dia chat', 'dh mo', 'humg'],
  },
  {
    name: 'Học viện Công nghệ Bưu chính Viễn thông (PTIT)',
    address: 'Km10 Nguyễn Trãi, Mộ Lao, Hà Đông, Hà Nội',
    lat: 20.9806,
    lng: 105.7879,
    aliases: ['buu chinh vien thong', 'hoc vien buu chinh', 'ptit'],
  },
  {
    name: 'Trường Đại học Kiến trúc Hà Nội (HAU)',
    address: 'Km10 Nguyễn Trãi, Văn Quán, Hà Đông, Hà Nội',
    lat: 20.9808,
    lng: 105.7897,
    aliases: ['dai hoc kien truc ha noi', 'dh kien truc', 'hau'],
  },
  {
    name: 'Trường Đại học Hà Nội (HANU)',
    address: 'Km9 Nguyễn Trãi, Trung Văn, Nam Từ Liêm, Hà Nội',
    lat: 20.9889,
    lng: 105.7944,
    aliases: ['dai hoc ha noi', 'dh ha noi', 'hanu'],
  },
  {
    name: 'Trường Đại học Giao thông Vận tải (UTC)',
    address: '3 Cầu Giấy, Láng Thượng, Đống Đa, Hà Nội',
    lat: 21.0281,
    lng: 105.8034,
    aliases: ['dai hoc giao thong van tai', 'dh giao thong', 'gtvt', 'utc'],
  },
  {
    name: 'Trường Đại học FPT Hà Nội (Hòa Lạc)',
    address: 'Khu Công nghệ cao Hòa Lạc, Thạch Thất, Hà Nội',
    lat: 21.0128,
    lng: 105.5253,
    aliases: ['dai hoc fpt', 'dh fpt', 'fpt hoa lac', 'hoa lac'],
  },
  {
    name: 'Trường Đại học Phenikaa',
    address: 'Nguyễn Trác, Yên Nghĩa, Hà Đông, Hà Nội',
    lat: 20.9621,
    lng: 105.7478,
    aliases: ['dai hoc phenikaa', 'dh phenikaa', 'phenikaa'],
  },
  {
    name: 'Trường Đại học Kinh doanh và Công nghệ Hà Nội (HUBT)',
    address: '29A Ngõ 124 Vĩnh Tuy, Hai Bà Trưng, Hà Nội',
    lat: 20.9997,
    lng: 105.8758,
    aliases: ['kinh doanh va cong nghe', 'hubt', 'vinh tuy'],
  },
  {
    name: 'Keangnam Hanoi Landmark Tower',
    address: 'Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội',
    lat: 21.0171,
    lng: 105.783,
    aliases: ['keangnam', 'landmark 72', 'pham hung', 'me tri'],
  },
  {
    name: 'Bến xe Mỹ Đình',
    address: '20 Phạm Hùng, Mỹ Đình 2, Nam Từ Liêm, Hà Nội',
    lat: 21.0285,
    lng: 105.7783,
    aliases: ['ben xe my dinh', 'my dinh'],
  },
  {
    name: 'Bến xe Giáp Bát',
    address: 'Giải Phóng, Giáp Bát, Hoàng Mai, Hà Nội',
    lat: 20.9803,
    lng: 105.8415,
    aliases: ['ben xe giap bat', 'giap bat'],
  },
  {
    name: 'Hồ Hoàn Kiếm (Hồ Gươm)',
    address: 'Quận Hoàn Kiếm, Hà Nội',
    lat: 21.0288,
    lng: 105.8522,
    aliases: ['ho guom', 'ho hoan kiem', 'pho co ha noi'],
  },

  // ================= TP. HỒ CHÍ MINH =================
  {
    name: 'Làng Đại học Thủ Đức (ĐHQG TP.HCM)',
    address: 'Khu đô thị ĐHQG, Linh Trung, TP. Thủ Đức, TP. Hồ Chí Minh',
    lat: 10.8752,
    lng: 106.8007,
    aliases: ['lang dai hoc thu duc', 'lang dai hoc', 'dhqg tphcm', 'linh trung thu duc'],
  },
  {
    name: 'Trường Đại học Bách khoa - ĐHQG TP.HCM (HCMUT)',
    address: '268 Lý Thường Kiệt, Phường 14, Quận 10, TP. Hồ Chí Minh',
    lat: 10.7721,
    lng: 106.6578,
    aliases: ['bach khoa tphcm', 'dh bach khoa tphcm', 'hcmut', '268 ly thuong kiet'],
  },
  {
    name: 'Đại học Kinh tế TP. Hồ Chí Minh (UEH)',
    address: '59C Nguyễn Đình Chiểu, Quận 3, TP. Hồ Chí Minh',
    lat: 10.7828,
    lng: 106.6951,
    aliases: ['dai hoc kinh te tphcm', 'dh kinh te tphcm', 'ueh'],
  },
  {
    name: 'Trường Đại học Công nghệ TP.HCM (HUTECH)',
    address: '475A Điện Biên Phủ, Phường 25, Bình Thạnh, TP. Hồ Chí Minh',
    lat: 10.8017,
    lng: 106.7145,
    aliases: ['hutech', 'dai hoc cong nghe tphcm', 'ngã tư hàng xanh', 'hang xanh'],
  },
  {
    name: 'Trường Đại học Tôn Đức Thắng (TDTU)',
    address: '19 Nguyễn Hữu Thọ, Tân Phong, Quận 7, TP. Hồ Chí Minh',
    lat: 10.7326,
    lng: 106.6998,
    aliases: ['ton duc thang', 'dh ton duc thang', 'tdtu', 'quan 7'],
  },
  {
    name: 'Trường Đại học Văn Lang (Cơ sở 3)',
    address: '69/68 Đặng Thùy Trâm, Phường 13, Bình Thạnh, TP. Hồ Chí Minh',
    lat: 10.8275,
    lng: 106.6999,
    aliases: ['dai hoc van lang', 'dh van lang', 'vlu'],
  },
  {
    name: 'Trường Đại học Công nghiệp TP.HCM (IUH)',
    address: '12 Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP. Hồ Chí Minh',
    lat: 10.8222,
    lng: 106.6875,
    aliases: ['dai hoc cong nghiep tphcm', 'iuh', 'go vap'],
  },
  {
    name: 'Trường Đại học Tài chính - Marketing (UFM)',
    address: '778 Nguyễn Kiệm, Phường 4, Phú Nhuận, TP. Hồ Chí Minh',
    lat: 10.8124,
    lng: 106.6789,
    aliases: ['tai chinh marketing', 'ufm'],
  },
  {
    name: 'Trường Đại học Sư phạm Kỹ thuật TP.HCM (HCMUTE)',
    address: '1 Võ Văn Ngân, Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí Minh',
    lat: 10.8507,
    lng: 106.7719,
    aliases: ['su pham ky thuat', 'spkt', 'hcmute', 'vo van ngan'],
  },
  {
    name: 'Vinhomes Central Park / Landmark 81',
    address: '720A Điện Biên Phủ, Phường 22, Bình Thạnh, TP. Hồ Chí Minh',
    lat: 10.7951,
    lng: 106.7218,
    aliases: ['landmark 81', 'vinhomes central park', 'vinhomes tan cang'],
  },
  {
    name: 'Chợ Bến Thành',
    address: 'Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
    lat: 10.7725,
    lng: 106.698,
    aliases: ['cho ben thanh', 'ben thanh', 'quan 1'],
  },
  {
    name: 'Sân bay Quốc tế Tân Sơn Nhất',
    address: 'Trường Sơn, Phường 2, Tân Bình, TP. Hồ Chí Minh',
    lat: 10.8185,
    lng: 106.6588,
    aliases: ['san bay tan son nhat', 'tan son nhat', 'tan binh'],
  },

  // ================= ĐÀ NẴNG =================
  {
    name: 'Trường Đại học Bách khoa - ĐH Đà Nẵng (DUT)',
    address: '54 Nguyễn Lương Bằng, Hòa Khánh Bắc, Liên Chiểu, Đà Nẵng',
    lat: 16.0738,
    lng: 108.1499,
    aliases: ['bach khoa da nang', 'dut', 'lien chieu da nang'],
  },
  {
    name: 'Trường Đại học Kinh tế - ĐH Đà Nẵng (DUE)',
    address: '71 Ngũ Hành Sơn, Mỹ An, Ngũ Hành Sơn, Đà Nẵng',
    lat: 16.0472,
    lng: 108.2406,
    aliases: ['kinh te da nang', 'due', 'ngu hanh son da nang'],
  },
  {
    name: 'Cầu Rồng Đà Nẵng',
    address: 'Quận Hải Châu, Đà Nẵng',
    lat: 16.0611,
    lng: 108.2274,
    aliases: ['cau rong', 'hai chau da nang'],
  },
];

const STOP_WORDS = new Set([
  'viet', 'nam', 'tp', 'thanh', 'pho', 'quan', 'huyen', 'phuong', 'xa', 'duong', 'pho', 'so', 'nha',
]);

export function stripAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAccentedLower(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Mở rộng viết tắt phổ biến trước khi gửi lên Geocoder API
 * (VD: "ĐH Thương Mại" -> "Trường Đại học Thương Mại")
 */
export function expandVietnamesePlaceQuery(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed
    .replace(/^(?:đh|dh)\b/i, 'Trường Đại học')
    .replace(/^(?:đại học)\b/i, 'Trường Đại học')
    .replace(/^(?:hv)\b/i, 'Học viện')
    .replace(/^(?:cđ|cd)\b/i, 'Trường Cao đẳng')
    .replace(/^(?:bx)\b/i, 'Bến xe')
    .replace(/^(?:bv)\b/i, 'Bệnh viện')
    .replace(/^(?:kcn)\b/i, 'Khu công nghiệp');
}

/**
 * Chấm điểm mức độ khớp từ khóa tiếng Việt (ưu tiên khớp có dấu chính xác để
 * "Thương Mại" KHÔNG bị nhầm sang "Tương Mai", và loại bỏ kết quả lạc sang tỉnh khác).
 */
function scoreCandidateMatch(queryRaw: string, title: string, fullAddress: string): number {
  const qPlain = stripAccents(queryRaw);
  const qAccented = normalizeAccentedLower(queryRaw);
  if (!qPlain) return 0;

  const hayPlain = stripAccents(`${title} ${fullAddress}`);
  const hayAccented = normalizeAccentedLower(`${title} ${fullAddress}`);
  const titlePlain = stripAccents(title);
  const titleAccented = normalizeAccentedLower(title);

  // Cụm nguyên vẹn có dấu trong tiêu đề -> cực kỳ chính xác
  let score = 0;
  if (titleAccented.includes(qAccented)) score += 65;
  else if (hayAccented.includes(qAccented)) score += 45;
  else if (titlePlain.includes(qPlain)) score += 35;
  else if (hayPlain.includes(qPlain)) score += 20;

  const qTokensPlain = qPlain.split(' ').filter(t => t.length > 1 && !STOP_WORDS.has(t));
  const qTokensAccented = qAccented.split(' ').filter(t => t.length > 1);

  if (qTokensPlain.length === 0) return score;

  let matchedPlain = 0;
  for (const tok of qTokensPlain) {
    if (hayPlain.includes(tok)) matchedPlain++;
  }

  let matchedAccented = 0;
  for (const tok of qTokensAccented) {
    if (hayAccented.includes(tok)) matchedAccented++;
  }

  const plainRatio = matchedPlain / qTokensPlain.length;
  const accentRatio = qTokensAccented.length ? matchedAccented / qTokensAccented.length : 0;

  // Nếu người dùng gõ có dấu (VD "thương mại") nhưng kết quả chỉ khớp không dấu ("tương mai") -> trừ mạnh!
  const userTypedDiacritics = qPlain !== qAccented;
  if (userTypedDiacritics && accentRatio < 0.5) {
    return 0;
  }
  if (plainRatio < 0.6) {
    return 0;
  }

  score += plainRatio * 25 + accentRatio * 30;
  return Math.round(score);
}

/**
 * Tìm nhanh trong danh mục 40+ trường ĐH / địa danh phổ biến (0ms, không cần mạng)
 */
export function matchCuratedPlaces(queryRaw: string, limit = 5): GeoPlace[] {
  const qPlain = stripAccents(queryRaw);
  if (!qPlain) {
    return CURATED_LANDMARKS.slice(0, limit).map((item, idx) => ({
      id: `curated-${idx}`,
      name: item.name,
      address: item.address,
      lat: item.lat,
      lng: item.lng,
      source: 'curated',
      score: 100,
    }));
  }

  const scored: GeoPlace[] = [];
  CURATED_LANDMARKS.forEach((item, idx) => {
    const aliasHit = item.aliases.some(a => a.includes(qPlain) || qPlain.includes(a));
    const baseScore = scoreCandidateMatch(queryRaw, item.name, `${item.address} ${item.aliases.join(' ')}`);
    const finalScore = aliasHit ? Math.max(baseScore, 95) + 25 : baseScore;
    if (finalScore >= 48) {
      scored.push({
        id: `curated-${idx}`,
        name: item.name,
        address: item.address,
        lat: item.lat,
        lng: item.lng,
        source: 'curated',
        score: finalScore,
      });
    }
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

async function fetchArcGisPlaces(queryRaw: string, signal?: AbortSignal): Promise<GeoPlace[]> {
  const expanded = expandVietnamesePlaceQuery(queryRaw);
  const baseParams = {
    f: 'json',
    countryCode: 'VNM',
    maxLocations: '6',
    outFields: 'PlaceName,Place_addr,Match_addr,City,Region',
  };

  // Gọi song song POI (trường học, tòa nhà, địa danh) và Address tổng quát
  const poiUrl =
    'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?' +
    new URLSearchParams({ ...baseParams, SingleLine: expanded, category: 'POI' }).toString();
  const addrUrl =
    'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?' +
    new URLSearchParams({ ...baseParams, SingleLine: queryRaw }).toString();

  const responses = await Promise.allSettled([
    fetch(poiUrl, { signal }).then(r => (r.ok ? r.json() : null)),
    fetch(addrUrl, { signal }).then(r => (r.ok ? r.json() : null)),
  ]);

  const results: GeoPlace[] = [];
  responses.forEach((res, rIdx) => {
    if (res.status !== 'fulfilled' || !res.value?.candidates) return;
    for (const c of res.value.candidates) {
      const lat = Number(c?.location?.y);
      const lng = Number(c?.location?.x);
      if (!isInVietnam(lat, lng)) continue;
      const placeName = String(c?.attributes?.PlaceName || '').trim();
      const placeAddr = String(c?.attributes?.Place_addr || c?.address || '').trim();
      const title = placeName || placeAddr.split(',')[0] || queryRaw;
      const address = placeAddr || String(c?.address || '').trim();

      const matchScore = scoreCandidateMatch(queryRaw, title, address);
      const expandedScore = expanded !== queryRaw ? scoreCandidateMatch(expanded, title, address) : 0;
      const bestMatch = Math.max(matchScore, expandedScore);
      if (bestMatch < 42) continue;

      results.push({
        id: `arcgis-${rIdx}-${lat.toFixed(5)}-${lng.toFixed(5)}`,
        name: title,
        address,
        lat,
        lng,
        source: 'arcgis',
        score: bestMatch + (rIdx === 0 ? 12 : 0) + Math.round((Number(c.score) || 0) * 0.15),
      });
    }
  });
  return results;
}

async function fetchPhotonPlaces(queryRaw: string, signal?: AbortSignal): Promise<GeoPlace[]> {
  const url =
    'https://photon.komoot.io/api/?' +
    new URLSearchParams({
      q: queryRaw,
      limit: '6',
      bbox: '102.14,8.18,109.47,23.39',
    }).toString();

  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data?.features)) return [];

  const results: GeoPlace[] = [];
  for (const f of data.features) {
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!isInVietnam(lat, lng)) continue;

    const p = f.properties || {};
    if (p.countrycode && String(p.countrycode).toUpperCase() !== 'VN') continue;
    const name = String(p.name || p.street || '').trim();
    const parts = [p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street, p.district || p.locality, p.city || p.state]
      .filter(Boolean)
      .map(String);
    const address = parts.join(', ') || name;
    if (!name && !address) continue;

    const matchScore = scoreCandidateMatch(queryRaw, name || address, address);
    if (matchScore < 42) continue;

    results.push({
      id: `photon-${lat.toFixed(5)}-${lng.toFixed(5)}`,
      name: name || address,
      address,
      lat,
      lng,
      source: 'photon',
      score: matchScore + 10,
    });
  }
  return results;
}

/**
 * Tìm kiếm & gợi ý địa điểm tại Việt Nam kết hợp 3 tầng:
 * 1. Danh mục địa danh / trường ĐH xác thực (0ms)
 * 2. ArcGIS World Geocoder (POI + Địa chỉ)
 * 3. Photon OpenStreetMap Vietnam
 * Chỉ trả về các kết quả thực sự khớp từ khóa (loại bỏ kết quả sai tỉnh/sai dấu).
 */
export async function searchVietnamPlaces(queryRaw: string, signal?: AbortSignal, limit = 6): Promise<GeoPlace[]> {
  const trimmed = queryRaw.trim();
  if (!trimmed) return matchCuratedPlaces('', limit);

  const curated = matchCuratedPlaces(trimmed, limit);

  const settled = await Promise.allSettled([
    fetchArcGisPlaces(trimmed, signal),
    fetchPhotonPlaces(trimmed, signal),
  ]);

  if (signal?.aborted) return curated;

  const combined: GeoPlace[] = [...curated];
  for (const s of settled) {
    if (s.status === 'fulfilled') combined.push(...s.value);
  }

  // Khử trùng lặp các điểm gần nhau (< ~180m) hoặc trùng tên
  combined.sort((a, b) => b.score - a.score);
  const deduped: GeoPlace[] = [];
  for (const item of combined) {
    const isDup = deduped.some(existing => {
      const closeCoords = Math.abs(existing.lat - item.lat) < 0.0018 && Math.abs(existing.lng - item.lng) < 0.0018;
      const sameTitle = stripAccents(existing.name) === stripAccents(item.name) && Math.abs(existing.lat - item.lat) < 0.02;
      return closeCoords || sameTitle;
    });
    if (!isDup) deduped.push(item);
    if (deduped.length >= limit) break;
  }

  return deduped;
}

/**
 * Reverse geocode tọa độ sang địa chỉ tiếng Việt (dùng cho MapPicker của Chủ trọ, không phụ thuộc Nominatim)
 */
export async function reverseGeocodeVietnam(lat: number, lng: number, signal?: AbortSignal): Promise<string | null> {
  if (!isInVietnam(lat, lng)) return null;
  try {
    const url =
      'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?' +
      new URLSearchParams({
        f: 'json',
        location: `${lng},${lat}`,
        langCode: 'vi',
      }).toString();
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address?.LongLabel || data?.address?.Match_addr;
      if (addr) {
        return String(addr).replace(/,\s*VNM$/i, '').trim();
      }
    }
  } catch {
    // Fallback sang Photon reverse
  }

  try {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      const p = data?.features?.[0]?.properties;
      if (p) {
        const parts = [p.name, p.street, p.district, p.city || p.state].filter(Boolean);
        if (parts.length > 0) return parts.join(', ');
      }
    }
  } catch {
    // ignore
  }
  return null;
}
