import { roomTypeLabels } from '../types/roomType';
import React, { useState, useEffect, useId, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Wallet, BedDouble, ArrowRight, Pause, Play, House, ShieldCheck, Zap, Heart, Phone, FileCheck, Check, ChevronDown, Building2, Users, GraduationCap, Maximize2, TramFront, Link as LinkIcon } from 'lucide-react';
import { useAuth } from '../store/AuthContext';

import './Home.css';
import api from '../apis/axiosClient';
import { ListingCard } from '../components/ListingCard';
import { useRoomFavorites } from '../hooks/useRoomFavorites';

interface Room {
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  description: string;
  images: Array<{ id: number; imageUrl: string; isCover: boolean }>;
  ratingAverage: number;
  ratingCount: number;
  landlordId: number;
  landlordName: string;
  landlordAvatar?: string;
  landlordVerified: boolean;
  createdAt: string;
}

const districts = [
  ['Cầu Giấy', 'Hà Nội', 'cau-giay'], ['Bình Thạnh', 'TP. Hồ Chí Minh', 'binh-thanh'],
  ['Hải Châu', 'Đà Nẵng', 'hai-chau'], ['Quận 7', 'TP. Hồ Chí Minh', 'quan-7'], ['Thủ Đức', 'TP. Hồ Chí Minh', 'thu-duc'],
];
const benefits = [
  { icon: House, title: 'Đa dạng lựa chọn', detail: 'Phòng trọ, nhà trọ, căn hộ mini' },
  { icon: ShieldCheck, title: 'Thông tin minh bạch', detail: 'Xem ảnh thật và chi phí thuê' },
  { icon: Zap, title: 'Liên hệ trực tiếp', detail: 'Kết nối nhanh với chủ trọ' },
  { icon: Heart, title: 'Lưu tin yêu thích', detail: 'Dễ dàng theo dõi và so sánh' },
];
const steps = [
  { icon: Search, title: 'Tìm phòng phù hợp', detail: 'Lọc theo khu vực, giá tiền và loại phòng bạn muốn.' },
  { icon: Phone, title: 'Liên hệ chủ trọ', detail: 'Trao đổi trực tiếp để xem phòng và thống nhất giá thuê.' },
  { icon: FileCheck, title: 'Ký hợp đồng và dọn vào ở', detail: 'Hoàn tất thủ tục và bắt đầu cuộc sống mới.' },
];
const needs = [
  { icon: Building2, text: 'Phòng đơn', query: 'roomType=SINGLE' }, { icon: BedDouble, text: 'Căn hộ mini', query: 'roomType=APARTMENT' },
  { icon: House, text: 'Nhà nguyên căn', query: 'roomType=HOUSE' }, { icon: Users, text: 'Phòng đôi', query: 'roomType=DOUBLE' },
  { icon: GraduationCap, text: 'Ký túc xá', query: 'roomType=DORM' }, { icon: TramFront, text: 'Gần bến xe', query: 'search=bến+xe' },
  { icon: Maximize2, text: 'Từ 25 m²', query: 'areaMin=25' }, { icon: Wallet, text: 'Đến 3 triệu', query: 'priceMax=3000000' },
];
type FilterOption = { value: string; text: string };
const roomTypes = Object.entries(roomTypeLabels);
const typeOptions = [{ value: '', text: 'Loại phòng' }, ...roomTypes.map(([value,text]) => ({value,text}))];
const budgetOptions = [{ value: '', text: 'Khoảng giá' }, ...[2, 3, 4, 5, 10].map(n => ({ value: String(n * 1000000), text: `Đến ${n} triệu` }))];
const photos = ['/home/sunlit-room.jpg', 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1280&q=80', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1280&q=80'];
function HomeFilter({ label, icon, options, value, onChange }: {
  label: string; icon: React.ReactNode; options: FilterOption[]; value: string; onChange: (value: string) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const selected = options.findIndex(option => option.value === value);
  const open = active !== null;

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function choose(index: number) {
    onChange(options[index].value);
    setActive(null);
  }

  function handleKey(event: React.KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case 'ArrowDown': setActive(open ? Math.min(active + 1, options.length - 1) : selected); break;
      case 'ArrowUp': setActive(open ? Math.max(active - 1, 0) : selected); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(options.length - 1); break;
      case 'Escape': setActive(null); break;
      case 'Enter':
      case ' ':
        if (open) choose(active);
        else setActive(selected);
        break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <div className="home-filter" ref={root}>
      <button type="button" className="filter-trigger" role="combobox" aria-expanded={open}
        aria-controls={id} aria-label={label} aria-activedescendant={open ? `${id}-${active}` : undefined}
        onBlur={() => setActive(null)} onKeyDown={handleKey} onClick={() => setActive(open ? null : selected)}>
        {icon}<strong>{options[selected].text}</strong><ChevronDown className="filter-chevron" />
      </button>
      <ul id={id} role="listbox" aria-label={label} hidden={!open} className="filter-options">
        {options.map((option, index) => (
          <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={selected === index}
            data-active={active === index} onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>
            {option.text}{selected === index && <Check size={15} aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [paused, setPaused] = useState(false);
  const { user } = useAuth();
  const postLink = !user ? '/register/landlord' : user.role === 'LANDLORD' ? '/landlord/rooms/new' : user.role === 'ADMIN' ? '/admin/rooms' : '/tenant/profile';
  const { favorites, handleToggleFavorite } = useRoomFavorites();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [region, setRegion] = useState('');
  const [roomType, setRoomType] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [slide, setSlide] = useState(0);
  const [shareMessage, setShareMessage] = useState('');
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSlide(i => (i + 1) % photos.length), 9000);
    return () => window.clearInterval(timer);
  }, [paused]);
  useEffect(() => {
    const controller = new AbortController();
    api.get('/rooms', { params: { page: 0, size: 4 }, signal: controller.signal })
      .then(({data}) => setRooms(data.content || []))
      .catch(() => { if (!controller.signal.aborted) setLoadError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (region.trim()) params.set('search', region.trim());
    if (roomType) params.set('roomType', roomType);
    if (priceMax) params.set('priceMax', priceMax);
    navigate('/rooms?' + params);
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.origin); setShareMessage('Đã sao chép liên kết'); }
    catch { setShareMessage(window.location.origin); }
  }
  return (
    <main className="discovery-home">
      <section className="discovery-hero">
        <div className="hero-scenes" aria-hidden="true">{photos.map((src,i) => <img key={src} className={i === slide ? 'visible' : ''} src={src} alt="" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/home/sunlit-room.jpg'; }} />)}</div>
        <div className="discovery-wrap discovery-intro">
          <h1>Tìm phòng trọ phù hợp<br/><em>với bạn</em></h1>
          <p>Khám phá phòng trọ, nhà trọ, căn hộ mini trên toàn quốc.<br/>Tìm kiếm nhanh chóng, thông tin rõ ràng, liên hệ trực tiếp.</p>
          <form className="discovery-search" onSubmit={submit}>
            <label><MapPin/><input aria-label="Khu vực hoặc tên phòng" placeholder="Chọn khu vực" list="district-options" value={region} onChange={e=>setRegion(e.target.value)}/><datalist id="district-options">{districts.map(([name])=><option key={name} value={name}/>)}</datalist></label>
            <HomeFilter label="Loại phòng" icon={<BedDouble/>} options={typeOptions} value={roomType} onChange={setRoomType}/>
            <HomeFilter label="Khoảng giá" icon={<Wallet/>} options={budgetOptions} value={priceMax} onChange={setPriceMax}/>
            <button className="discovery-cta" type="submit"><Search size={19}/>Tìm kiếm</button>
          </form>
        </div>
        <button className="scene-toggle" onClick={()=>setPaused(!paused)} aria-label={paused ? 'Phát ảnh nền' : 'Tạm dừng ảnh nền'}>{paused ? <Play size={14}/> : <Pause size={14}/>}</button>
      </section>
      <section className="discovery-wrap benefits" aria-label="Tiện ích RoomMatch">{benefits.map(({icon:Icon,title,detail})=><div key={title}><i><Icon/></i><div><b>{title}</b><small>{detail}</small></div></div>)}</section>
      <section className="featured-band"><div className="discovery-wrap home-section">
        <header><h2>Phòng trọ nổi bật</h2><Link to="/rooms">Xem thêm <ArrowRight/></Link></header>
        {loading ? <p role="status">Đang tải phòng…</p> : rooms.length ? <div className="featured-grid">{rooms.map(room=><ListingCard key={room.id} room={room} saved={favorites.has(room.id)} onSave={handleToggleFavorite}/>)}</div> : <p>{loadError ? 'Chưa thể tải danh sách phòng.' : 'Chưa có phòng đang hiển thị.'}</p>}
      </div></section>
      <section className="discovery-wrap home-section">
        <header><h2>Khu vực được quan tâm</h2><Link to="/rooms">Xem tất cả <ArrowRight/></Link></header>
        <div className="district-grid">{districts.map(([name,city,pic])=><Link key={name} to={'/rooms?search='+encodeURIComponent(name)}><img src={'/home/'+pic+'.jpg'} alt="" loading="lazy"/><span><b>{name}</b><small>{city}</small></span></Link>)}</div>
      </section>
      <section className="journey-band" id="quy-trinh"><div className="discovery-wrap home-section">
        <h2>Thuê phòng dễ dàng chỉ với 3 bước</h2>
        <ol>{steps.map(({icon:Icon,title,detail},i)=><li key={title}><i><small>{i+1}</small><Icon/></i><h3>{title}</h3><p>{detail}</p></li>)}</ol>
        <div className="post-banner"><div><h2>Bạn có phòng trống?</h2><p>Đăng tin để người thuê tìm thấy phòng của bạn.</p><Link to={postLink}>Đăng phòng ngay <ArrowRight size={15}/></Link></div></div>
      </div></section>
      <section className="discovery-wrap home-section">
        <header><h2>Tìm theo nhu cầu</h2><Link to="/rooms">Xem tất cả <ArrowRight/></Link></header>
        <div className="needs-grid">{needs.map(({icon:Icon,text,query})=><Link key={text} to={'/rooms?'+query}><Icon/>{text}</Link>)}</div>
        <div className="campus-banner"><h2>Tìm trọ gần trường,<br/>đi học thuận tiện hơn</h2><p>Khám phá phòng trọ quanh khu đại học.</p><Link className="discovery-cta" to="/rooms?search=Đại+học">Khám phá ngay <ArrowRight size={15}/></Link></div>
        <div className="audience-grid">{[
          {title:'Dành cho người thuê',pic:'tenant',to:'/rooms',items:['Tìm phòng nhanh theo nhu cầu','Thông tin rõ ràng, hình ảnh thực tế','Liên hệ trực tiếp với chủ trọ','Lưu và so sánh phòng yêu thích']},
          {title:'Dành cho chủ trọ',pic:'landlord',to:postLink,items:['Đăng tin cho thuê dễ dàng','Tiếp nhận lịch xem phòng','Quản lý hợp đồng và hóa đơn','Theo dõi tình trạng phòng']},
        ].map(panel=><Link to={panel.to} key={panel.pic}><img src={'/home/'+panel.pic+'.jpg'} alt="" loading="lazy"/><div><h3>{panel.title}</h3>{panel.items.map(item=><p key={item}><Check size={15}/>{item}</p>)}</div></Link>)}</div>
        <div className="mobile-banner"><img src="/home/mobile.jpg" alt="" loading="lazy"/><h2>Trải nghiệm RoomMatch<br/>mọi lúc, mọi nơi</h2><div><button onClick={copyLink}><LinkIcon size={16}/> Sao chép liên kết</button><small role="status">{shareMessage}</small></div></div>
      </section>
      <section className="discovery-wrap home-section renter-guide" id="cam-nang"><header><h2>Cẩm nang thuê phòng</h2></header>
        <details><summary>Tiền thuê mỗi tháng gồm những khoản nào?</summary><p>Kiểm tra giá thuê, tiền điện, nước, internet, vệ sinh và gửi xe trong chi tiết phòng.</p></details>
        <details><summary>Nên kiểm tra gì khi đến xem phòng?</summary><p>Thử vòi nước, ổ cắm, khóa cửa và kiểm tra ánh sáng, thông gió, lối ra vào.</p></details>
      </section>
    </main>
  );
};