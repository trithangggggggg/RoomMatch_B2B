import { queryClient, queryKeys } from '../../apis/queryClient';
import { CmsPreview } from './CmsPreview';
import { fieldError, useDraftWarning } from './cmsFields';
import { ExternalLink, RotateCcw, Save } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import { useMutation, useQuery } from '@tanstack/react-query';
import api from '../../apis/axiosClient';
import { DEFAULT_HOMEPAGE_CONFIG as defaults, useHomepageConfig, type HomepageConfig } from '../../apis/homepageConfig';
import { useAuth } from '../../store/AuthContext';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import './AdminContent.css';

const tabs = [
  ['Hero & ảnh nền', ['hero']],
  ['Phòng nổi bật', ['featured','featuredRoomIds']],
  ['Khu vực & nhu cầu', ['districts','needs']],
  ['Banner & dịch vụ', ['benefits','steps','postBanner','campusBanner','audience','mobile','verifyService']],
  ['Cẩm nang & liên hệ', ['faqs','contact']],
] as const;

const labels: Record<string,string> = {
  hero:'Giới thiệu', badge:'Nhãn', title:'Tiêu đề', emphasis:'Dòng nhấn mạnh', detail:'Mô tả', photos:'Ảnh nền',
  showSearch:'Hiện thanh tìm kiếm', cta:'Nội dung nút', enabled:'Hiển thị', featured:'Phòng nổi bật',
  benefits:'Lợi ích', items:'Nội dung', icon:'Biểu tượng', districts:'Khu vực', name:'Tên quận', city:'Tỉnh / thành phố',
  image:'Ảnh', steps:'Quy trình thuê', needs:'Nhu cầu', text:'Nhãn', query:'Bộ lọc sau /rooms?',
  postBanner:'Đăng phòng', campusBanner:'Gần trường', audience:'Người thuê & chủ trọ', mobile:'Chia sẻ',
  to:'Đường dẫn nội bộ hoặc post', verifyService:'Kiểm chứng phòng hộ', formTitle:'Tiêu đề biểu mẫu',
  faqs:'Cẩm nang', question:'Câu hỏi', answer:'Trả lời', contact:'Liên hệ', hotline:'Hotline', email:'Email', zalo:'Số Zalo', address:'Địa chỉ',
};

function Order({index, length, move, remove}: {
  index:number; length:number; move:(to:number)=>void; remove:()=>void;
}) {
  return <div className="cms-order">
    <button disabled={!index} aria-label="Lên" onClick={()=>move(index-1)}>↑</button>
    <button disabled={index===length-1} aria-label="Xuống" onClick={()=>move(index+1)}>↓</button>
    <button onClick={remove}>Xóa</button>
  </div>;
}

function reorder<T>(items:T[], index:number, target:number) {
  const next = [...items];
  next.splice(target,0,...next.splice(index,1));
  return next;
}

function Field({name, value, change}: {name:string; value:unknown; change:(value:unknown)=>void}) {
  const [failed,setFailed] = useState('');
  const [editing,setEditing] = useState(false);
  const label = labels[name] ?? name;
  if (typeof value === 'boolean') return <label><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/> {label}</label>;
  if (Array.isArray(value)) return <div className={name==="photos"?"cms-list cms-media":"cms-list"}>
    {name==="photos" && <h3>Ảnh nền</h3>}
    {value.map((item,i)=><div key={i} className="cms-row" draggable={name==='photos'}
      onDragStart={e=>e.dataTransfer.setData('application/x-photo',String(i))}
      onDragOver={e=>{if(name==='photos')e.preventDefault()}}
      onDrop={e=>{const from=e.dataTransfer.getData('application/x-photo');if(from && name==='photos'){e.preventDefault();change(reorder(value,Number(from),i))}}}>
      <strong>{name==='photos'?'Ảnh':'Mục'} {i+1}</strong>
      <Order index={i} length={value.length} move={to=>change(reorder(value,i,to))}
        remove={()=>{if(value.length===1){void Swal.fire({title:'Không thể xóa mục cuối',text:'Cần giữ ít nhất một mục. Bạn có thể tắt hiển thị cả khối.',icon:'info',confirmButtonText:'Đã hiểu',confirmButtonColor:'#087c28'});} else change(value.filter((_,j)=>j!==i));}}/>
      <Field name={name} value={item} change={v=>change(value.map((old,j)=>i===j?v:old))}/>
    </div>)}
    <button onClick={()=>change([...value,typeof value[0]==='string'?'':structuredClone(value[0])])}>+ Thêm mục</button>
  </div>;
  if (value && typeof value==='object') return <div className="cms-fields">
    {Object.entries(value).map(([key,item])=><Field key={key} name={key} value={item} change={v=>change({...value,[key]:v})}/>)}
  </div>;
  const text = String(value);
  const error = fieldError(name,text);
  const input = <input aria-label={label} aria-invalid={!!error} value={text} onChange={e=>change(e.target.value)}/>;
  const message = error && <small role="alert">{error}</small>;
  if (['photos','image'].includes(name)) return <div className="cms-photo">
    {!error && <a href={text} target="_blank" rel="noopener noreferrer" title="Xem ảnh">{failed===text ? <span className="cms-missing">Không tải được ảnh</span> : <img draggable={false} src={text} alt={label} onError={()=>setFailed(text)}/>}</a>}
    <button onClick={()=>setEditing(!editing)}>{editing?'Đóng':'Đổi ảnh'}</button>
    {(editing||error) && <label>URL ảnh{input}{message}</label>}
  </div>;
  return <label>{label}
    {name==='icon' ? <select value={text} onChange={e=>change(e.target.value)}>
      {'House ShieldCheck Zap Heart Search Phone FileCheck Building2 BedDouble Users GraduationCap TramFront Maximize2 Wallet'.split(' ').map(icon=><option key={icon}>{icon}</option>)}
    </select> : ['answer','detail'].includes(name) ? <textarea rows={3} aria-invalid={!!error} value={text} onChange={e=>change(e.target.value)}/> : input}
    {message}
  </label>;
}

type Room = {id:number; roomName:string; address:string};
function Pins({ids,change}:{ids:number[];change:(ids:number[])=>void}) {
  const [search,setSearch] = useState('');
  const [page,setPage] = useState(0);
  const [term,setTerm] = useState('');
  const rooms = useQuery({
    queryKey:['rooms','cms',term,page],
    queryFn:async()=> (await api.get<{content:Room[];last:boolean}>('/rooms',{params:{search:term,page,size:10}})).data,
    refetchOnMount:true,
  });
  const pinned = useQuery({
    queryKey:['rooms','pinned',ids],
    queryFn:()=>Promise.all(ids.map(id=>api.get<Room>('/rooms/'+id).then(r=>r.data).catch(()=>null))),
  });
  return <>
    <p>Đã ghim {ids.length}/6 phòng. Các vị trí trống sẽ hiển thị phòng mới nhất.</p>
    {ids.map((id,i)=><div key={id} className="cms-row">
      <Order index={i} length={ids.length} move={to=>change(reorder(ids,i,to))} remove={()=>change(ids.filter(n=>n!==id))}/>
      {i+1}. {pinned.data?.[i]?.roomName ?? '#'+id}
    </div>)}
    <form onSubmit={e=>{e.preventDefault();setTerm(search.trim());setPage(0)}}>
      <input placeholder="Tên phòng hoặc địa chỉ" value={search} onChange={e=>setSearch(e.target.value)}/><button>Tìm</button>
    </form>
    {rooms.isError && <button onClick={()=>rooms.refetch()}>Thử tải lại</button>}
    {rooms.data?.content.map(room=><div className="cms-row" key={room.id}>
      <button className="cms-order" disabled={ids.length>=6&&!ids.includes(room.id)}
        onClick={()=>change(ids.includes(room.id)?ids.filter(n=>n!==room.id):[...ids,room.id])}>{ids.includes(room.id)?'Bỏ ghim':'Ghim'}</button>
      <b>{room.roomName}</b><p>{room.address}</p>
    </div>)}
    <button disabled={!page} onClick={()=>setPage(page-1)}>Trước</button> {page+1} <button disabled={!rooms.data||rooms.data.last} onClick={()=>setPage(page+1)}>Sau</button>
  </>;
}

export default function AdminHomepageCms() {
  const {showToast} = useAuth();
  const {data,isError,refetch} = useHomepageConfig();
  const formPane = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [compact,setCompact] = useState(()=>matchMedia('(max-width:1120px)').matches);
  useEffect(()=>{
    const media = matchMedia('(max-width:1120px)');
    const update = ()=>setCompact(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const [draft,setDraft] = useState<HomepageConfig>();
  const [tab,setTab] = useState(0);
  const [block,setBlock] = useState('hero');
  const config = draft ?? data ?? defaults;
  const dirty = !!data && JSON.stringify(config)!==JSON.stringify(data);
  const invalid = tabs.map(([,keys])=>keys.some(k=>fieldError(k,config[k])));
  useDraftWarning(dirty);
  const save = useMutation({
    mutationFn:()=>api.put('/admin/homepage-config',config),
    onSuccess:()=>{queryClient.setQueryData(queryKeys.homepageConfig, config);setDraft(undefined);showToast('Đã lưu trang chủ','success');},
    onError:()=>showToast('Không thể lưu trang chủ. Vui lòng kiểm tra nội dung.','error'),
  });
  function preview() {
    const target = window.open('about:blank','_blank');
    if (!target) return showToast('Hãy cho phép mở tab xem trước','warning');
    target.sessionStorage.setItem('homepage-preview',JSON.stringify(config));
    target.opener = null;
    target.location.replace('/?preview=1');
  }
  if (isError) return <button onClick={()=>refetch()}>Thử tải lại cấu hình</button>;
  if (!data) return <TableSkeleton/>;
  return <div className="admin-content cms-editor">
    <header><div><h2>Quản lý Trang chủ</h2><span role="status">{invalid.includes(true)?'Kiểm tra các mục có lỗi':dirty?'Có thay đổi chưa lưu':'Đã đồng bộ'}</span></div>
      <button onClick={()=>compact ? dialog.current?.showModal() : preview()} title={compact?"Xem bản nháp":"Mở bản nháp trong tab mới"}><ExternalLink size={16}/> Xem trước</button>
      <button onClick={async()=>{
        const res = await Swal.fire({
          title: 'Khôi phục mặc định?',
          text: 'Thay bản nháp hiện tại bằng nội dung trang chủ mặc định?',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonText: 'Khôi phục',
          cancelButtonText: 'Hủy',
          confirmButtonColor: '#087c28',
          cancelButtonColor: '#64748b',
        });
        if(res.isConfirmed) setDraft(defaults);
      }}><RotateCcw size={16}/> Khôi phục mặc định</button>
      <button className="accent" disabled={!dirty||invalid.includes(true)||save.isPending} onClick={()=>save.mutate()}><Save size={16}/>{save.isPending?'Đang lưu…':'Lưu thay đổi'}</button>
    </header>
    <nav>{tabs.map(([title],i)=><button key={title} aria-pressed={tab===i} onClick={()=>{formPane.current?.scrollTo(0,0);setTab(i);setBlock(tabs[i][1][0])}}>{title}{invalid[i] && ' • Lỗi'}</button>)}</nav>
    <div className="cms-columns">
      <div className="cms-form-pane" ref={formPane} role="region" aria-label={tabs[tab][0]} tabIndex={0}>
        <fieldset disabled={save.isPending}>
      {tabs[tab][1].map(key=>key==='featuredRoomIds'
        ? <Pins key={key} ids={config.featuredRoomIds} change={featuredRoomIds=>setDraft({...config,featuredRoomIds})}/>
        : <section key={key} onFocus={()=>setBlock(key)}><h3>{labels[key]}</h3>
          <Field name={key} value={config[key]} change={v=>setDraft({...config,[key]:v})}/>
        </section>)}
        </fieldset>
      </div>
      {compact ? <dialog ref={dialog} className="cms-dialog" aria-label="Xem trước trang chủ">
        <CmsPreview config={config} block={block} close={()=>dialog.current?.close()} expand={preview}/>
      </dialog> : <CmsPreview config={config} block={block}/>}
    </div>
  </div>;
}
