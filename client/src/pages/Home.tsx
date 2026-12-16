import { normalizeConfig, DEFAULT_HOMEPAGE_CONFIG, useHomepageConfig } from '../apis/homepageConfig';
import { useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '../apis/queryClient';
import { ListingGridSkeleton } from '../components/skeleton/ListingCardSkeleton';
import { roomTypeLabels } from '../types/roomType';
import React, { useState, useEffect, useId, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Wallet, BedDouble, ArrowRight, Pause, Play, House, ShieldCheck, Zap, Heart, Phone, FileCheck, Check, ChevronDown, Building2, Users, GraduationCap, Maximize2, TramFront, Link as LinkIcon, X } from 'lucide-react';
import { useAuth } from '../store/AuthContext';

import './Home.css';
import api from '../apis/axiosClient';
import { ListingCard } from '../components/ListingCard';
import { RoomVerificationSection } from '../components/ConciergeBanner';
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

const icons = { House, ShieldCheck, Zap, Heart, Search, Phone, FileCheck, Building2, BedDouble, Users, GraduationCap, TramFront, Maximize2, Wallet };
function CmsIcon({ name }: { name: string }) {
  const Icon = Object.hasOwn(icons, name) ? icons[name as keyof typeof icons] : House;
  return <Icon />;
}

type FilterOption = { value: string; text: string };
const roomTypes = Object.entries(roomTypeLabels);
const typeOptions = [{ value: '', text: 'Loại phòng' }, ...roomTypes.map(([value,text]) => ({value,text}))];
const budgetOptions = [{ value: '', text: 'Khoảng giá' }, ...[2, 3, 4, 5, 10].map(n => ({ value: String(n * 1000000), text: `Đến ${n} triệu` }))];

const regionSuggestions = [
  { name: 'Hà Nội', city: 'Toàn thành phố' },
  { name: 'TP. Hồ Chí Minh', city: 'Toàn thành phố' },
  { name: 'Cầu Giấy', city: 'Hà Nội' },
  { name: 'Đống Đa', city: 'Hà Nội' },
  { name: 'Thanh Xuân', city: 'Hà Nội' },
  { name: 'Hai Bà Trưng', city: 'Hà Nội' },
  { name: 'Ba Đình', city: 'Hà Nội' },
  { name: 'Bình Thạnh', city: 'TP. Hồ Chí Minh' },
  { name: 'Quận 7', city: 'TP. Hồ Chí Minh' },
  { name: 'Thủ Đức', city: 'TP. Hồ Chí Minh' },
  { name: 'Hải Châu', city: 'Đà Nẵng' },
];

function RegionFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const query = value.trim().toLowerCase();
  const filtered = query
    ? regionSuggestions.filter(item =>
        item.name.toLowerCase().includes(query) || item.city.toLowerCase().includes(query)
      )
    : regionSuggestions;

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function pick(name: string) {
    onChange(name);
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setOpen(true);
      setActive(0);
      event.preventDefault();
      return;
    }
    if (!open) return;
    if (event.key === 'ArrowDown') {
      setActive(prev => Math.min(prev + 1, filtered.length - 1));
      event.preventDefault();
    } else if (event.key === 'ArrowUp') {
      setActive(prev => Math.max(prev - 1, 0));
      event.preventDefault();
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActive(-1);
      event.preventDefault();
    } else if (event.key === 'Enter' && active >= 0 && filtered[active]) {
      pick(filtered[active].name);
      event.preventDefault();
    }
  }

  return (
    <div className="home-filter region-filter" ref={root}>
      <div className="filter-trigger region-trigger" onClick={() => { inputRef.current?.focus(); setOpen(true); }}>
        <MapPin aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Khu vực hoặc tên phòng"
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
          placeholder="Chọn khu vực"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={e => { onChange(e.target.value); setOpen(true); setActive(-1); }}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button
            type="button"
            className="region-clear"
            aria-label="Xóa khu vực"
            onMouseDown={e => e.preventDefault()}
            onClick={e => { e.stopPropagation(); onChange(''); inputRef.current?.focus(); }}
          >
            <X size={14} />
          </button>
        )}
        <ChevronDown className={`filter-chevron${open ? ' is-open' : ''}`} aria-hidden="true" />
      </div>
      <ul id={id} role="listbox" aria-label="Gợi ý khu vực" hidden={!open || filtered.length === 0} className="filter-options region-options">
        {filtered.map((item, index) => {
          const isSelected = value.trim().toLowerCase() === item.name.toLowerCase();
          return (
            <li
              key={item.name}
              role="option"
              aria-selected={isSelected}
              data-active={active === index}
              onMouseDown={e => e.preventDefault()}
              onClick={() => pick(item.name)}
            >
              <span className="region-option-text">
                <strong>{item.name}</strong>
                <small>{item.city}</small>
              </span>
              {isSelected && <Check size={15} aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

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
  const { data: config = DEFAULT_HOMEPAGE_CONFIG } = useHomepageConfig();
  const { hero, benefits, featured, districts, steps, needs, campusBanner, postBanner, audience, mobile, faqs } = config;
  const photos = hero.photos;
  const [paused, setPaused] = useState(false);
  const { user } = useAuth();
  const postLink = !user ? '/register/landlord' : user.role === 'LANDLORD' ? '/landlord/rooms/new' : user.role === 'ADMIN' ? '/admin/rooms' : '/tenant/profile';
  const { favorites, handleToggleFavorite } = useRoomFavorites();
  const preview = window.location.search === '?preview=1';
  useEffect(() => {
    if (!preview || window.parent === window) return;
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'cms-draft') return;
      queryClient.setQueryData([...queryKeys.homepageConfig, 'preview'], normalizeConfig(event.data.config));
    }
    window.addEventListener('message', receive);
    parent.postMessage({type:'cms-ready'}, location.origin);
    return () => window.removeEventListener('message', receive);
  }, [preview]);
  const { data: rooms = [], isPending, isError: loadError } = useQuery({
    queryKey: preview ? [...queryKeys.featuredRooms, 'preview', config.featuredRoomIds] : queryKeys.featuredRooms,
    enabled: featured.enabled,
    queryFn: async () => {
      if (!preview) return (await api.get<Room[]>('/rooms/featured')).data;
      const [latest, pins] = await Promise.all([
        api.get<{content: Room[]}>('/rooms?size=6'),
        Promise.all(config.featuredRoomIds.map(id =>
          api.get<Room & {status: string}>('/rooms/' + id).then(r => r.data).catch(() => null)
        )),
      ]);
      const selected: Room[] = [];
      for (const pin of pins) if (pin?.status === 'DISPLAYING') selected.push(pin);
      return [...selected, ...latest.data.content.filter(room => !selected.some(pin => pin.id === room.id))].slice(0, 6);
    },
    refetchOnMount: true,
  });
  const [region, setRegion] = useState('');
  const [roomType, setRoomType] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [slide, setSlide] = useState(0);
  const [shareMessage, setShareMessage] = useState('');
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSlide(i => (i + 1) % photos.length), 9000);
    return () => window.clearInterval(timer);
  }, [paused, photos.length]);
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
        <div className="hero-scenes" aria-hidden="true">{photos.map((src,i) => <img key={i + src} fetchPriority={i === 0 ? "high" : "low"} decoding="async" className={i === slide % photos.length ? 'visible' : ''} src={src} alt="" onError={e => { if (!e.currentTarget.src.endsWith('/home/sunlit-room.jpg')) e.currentTarget.src = '/home/sunlit-room.jpg'; }} />)}</div>
        <div className="discovery-wrap discovery-intro">
          {hero.badge && <strong>{hero.badge}</strong>}
          <h1>{hero.title}<br/><em>{hero.emphasis}</em></h1>
          <p style={{ whiteSpace: 'pre-line' }}>{hero.detail}</p>
          {hero.showSearch &&
          <form className="discovery-search" onSubmit={submit}>
            <RegionFilter value={region} onChange={setRegion} />
            <HomeFilter label="Loại phòng" icon={<BedDouble/>} options={typeOptions} value={roomType} onChange={setRoomType}/>
            <HomeFilter label="Khoảng giá" icon={<Wallet/>} options={budgetOptions} value={priceMax} onChange={setPriceMax}/>
            <button className="discovery-cta" type="submit"><Search size={19}/>{hero.cta}</button>
          </form>}
        </div>
        <button className="scene-toggle" onClick={()=>setPaused(!paused)} aria-label={paused ? 'Phát ảnh nền' : 'Tạm dừng ảnh nền'}>{paused ? <Play size={14}/> : <Pause size={14}/>}</button>
      </section>
      {benefits.enabled && <section className="discovery-wrap benefits" aria-label="Tiện ích RoomMatch">
        {benefits.items.map(({icon,title,detail},i)=><div key={i}><i><CmsIcon name={icon}/></i><div><b>{title}</b><small>{detail}</small></div></div>)}
      </section>}
      {featured.enabled && <section className="featured-band"><div className="discovery-wrap home-section">
        <header><h2>{featured.title}</h2><Link to="/rooms">{featured.cta} <ArrowRight/></Link></header>
        {isPending ? <div className="featured-grid"><ListingGridSkeleton count={6} /></div> : rooms.length ? <div className="featured-grid">{rooms.map(room=><ListingCard key={room.id} room={room} saved={favorites.has(room.id)} onSave={handleToggleFavorite}/>)}</div> : <p>{loadError ? 'Chưa thể tải danh sách phòng.' : 'Chưa có phòng đang hiển thị.'}</p>}
      </div></section>}
      {districts.enabled && <section className="discovery-wrap home-section">
        <header><h2>{districts.title}</h2><Link to="/rooms">{districts.cta} <ArrowRight/></Link></header>
        <div className="district-grid">{districts.items.map(({name,city,image},i)=><Link key={i} to={'/rooms?search='+encodeURIComponent(name)}><img src={image} alt="" loading="lazy"/><span><b>{name}</b><small>{city}</small></span></Link>)}</div>
      </section>}
      {(steps.enabled || postBanner.enabled) && <section className="journey-band" id="quy-trinh"><div className="discovery-wrap home-section">
        {steps.enabled && <><h2>{steps.title}</h2>
        <ol>{steps.items.map(({icon,title,detail},i)=><li key={i}><i><small>{i+1}</small><CmsIcon name={icon}/></i><h3>{title}</h3><p>{detail}</p></li>)}</ol></>}
        {postBanner.enabled && <div className="post-banner"><img className="cms-bg" alt="" src={postBanner.image}/><div><h2>{postBanner.title}</h2><p>{postBanner.detail}</p><Link to={postBanner.to==='post'?postLink:postBanner.to}>{postBanner.cta} <ArrowRight size={15}/></Link></div></div>}
      </div></section>}
      <section className="discovery-wrap home-section">
        {needs.enabled && <><header><h2>{needs.title}</h2><Link to="/rooms">{needs.cta} <ArrowRight/></Link></header>
        <div className="needs-grid">{needs.items.map(({icon,text,query},i)=><Link key={i} to={'/rooms?'+query}><CmsIcon name={icon}/>{text}</Link>)}</div></>}
        {campusBanner.enabled && <div className="campus-banner"><img className="cms-bg" alt="" src={campusBanner.image}/><h2>{campusBanner.title}</h2><p>{campusBanner.detail}</p><Link className="discovery-cta" to={campusBanner.to==='post'?postLink:campusBanner.to}>{campusBanner.cta} <ArrowRight size={15}/></Link></div>}
        {audience.enabled && <div className="audience-grid">{audience.items.map((panel,i)=><Link to={panel.to==='post'?postLink:panel.to} key={i}><img src={panel.image} alt="" loading="lazy"/><div><h3>{panel.title}</h3>{panel.items.map((item,j)=><p key={j}><Check size={15}/>{item}</p>)}</div></Link>)}</div>}
        <RoomVerificationSection />
        {mobile.enabled && <div className="mobile-banner"><img src={mobile.image} alt="" loading="lazy"/><h2>{mobile.title}</h2><div><button onClick={copyLink}><LinkIcon size={16}/> {mobile.cta}</button><small role="status">{shareMessage}</small></div></div>}
      </section>
      {faqs.enabled && <section className="discovery-wrap home-section renter-guide" id="cam-nang"><header><h2>{faqs.title}</h2></header>
        {faqs.items.map((item,i)=><details key={i}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
      </section>}
    </main>
  );
};