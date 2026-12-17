import { useState } from 'react';
import Swal from 'sweetalert2';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X, Save } from 'lucide-react';
import { queryKeys } from '../../apis/queryClient';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import './AdminContent.css';

const types = { VERIFY_ROOM:'Kiểm chứng phòng hộ', FIND_ROOM:'Nhờ tìm phòng' };
const states = { NEW:'Mới tiếp nhận', IN_PROGRESS:'Đang xử lý', COMPLETED:'Đã hoàn thành', CANCELLED:'Đã hủy' };
interface RequestItem {
  id:number; type:keyof typeof types; status:keyof typeof states; requesterName:string; contactInfo:string;
  locationOrLink:string; budget?:string; note?:string; adminNote?:string; createdAt:string;
}
const endpoint = '/admin/concierge-requests';

export default function AdminConciergeRequests() {
  const {showToast} = useAuth();
  const [params,setParams] = useSearchParams();
  const [search,setSearch] = useState(params.get('search') ?? '');
  const [editing,setEditing] = useState<RequestItem>();
  const page = Number(params.get('page') || 0);
  const filter = (key:string,value:string) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (value) next.set(key,value);
    else next.delete(key);
    setParams(next);
  };
  const list = useQuery({
    queryKey:[...queryKeys.concierge,params.toString()],
    queryFn:async()=> (await api.get<{content:RequestItem[];totalPages:number;totalElements:number}>(endpoint,{params})).data,
    refetchOnMount:'always', refetchOnWindowFocus:'always',
  });
  const action = useMutation({
    mutationFn:({id,item}:{id:number;item?:RequestItem})=>item
      ? api.put(endpoint+'/'+id,{status:item.status,adminNote:item.adminNote})
      : api.delete(endpoint+'/'+id),
    onSuccess:(_, {item})=>{
      if (!item && page && list.data?.content.length===1) filter('page',String(page-1));
      setEditing(undefined);
      showToast(item?'Đã cập nhật yêu cầu':'Đã xóa yêu cầu','success');
    },
    onError:()=>showToast('Không thể xử lý yêu cầu, hãy thử lại.','error'),
  });
  const options = Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>);
  return <div className="admin-content concierge-page">
    <header>
      <h2>Hỗ trợ & Kiểm chứng ({list.data?.totalElements ?? '…'})</h2>
      <button type="button" className="btn btn-outline concierge-btn" onClick={()=>list.refetch()}>
        <RefreshCw size={15} /> Làm mới
      </button>
    </header>
    <nav className="concierge-tabs">
      {Object.entries({'':'Tất cả',...types}).map(([key,label])=>(
        <button key={key} type="button" className="concierge-tab"
          aria-pressed={(params.get('type')||'')===key} onClick={()=>filter('type',key)}>
          {label}
        </button>
      ))}
    </nav>
    <form className="concierge-filters" onSubmit={e=>{e.preventDefault();filter('search',search.trim());}}>
      <select aria-label="Trạng thái" value={params.get('status')||''} onChange={e=>filter('status',e.target.value)}>
        <option value="">Mọi trạng thái</option>{options}
      </select>
      <select aria-label="Thời gian" value={params.get('days')||'0'} onChange={e=>filter('days',e.target.value)}>
        <option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option>
      </select>
      <input type="search" placeholder="SĐT, tên hoặc địa chỉ" value={search} onChange={e=>setSearch(e.target.value)}/>
      <button type="submit" className="btn btn-primary concierge-btn">
        <Search size={15} /> Tìm kiếm
      </button>
    </form>
    {list.isPending ? <TableSkeleton/> : list.isError ? <p>Không tải được yêu cầu. Hãy nhấn Làm mới.</p> :
      <div className="table-container"><table className="portal-table">
        <thead><tr>{['Loại yêu cầu','Khách hàng','Khu vực / Link','Nhu cầu','Trạng thái','Ghi chú xử lý','Thao tác'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{list.data.content.map(r=><tr key={r.id}>
          <td data-mobile="title"><span className={'lead-kind '+r.type}>{types[r.type]}</span><br/>{new Date(r.createdAt).toLocaleString('vi-VN')}</td>
          <td data-label="Khách hàng">{r.requesterName || 'Khách'}<br/><a href={'tel:'+r.contactInfo.replace(/[^+0-9]/g,'')}>{r.contactInfo}</a></td>
          <td data-label="Khu vực / Link">{/^https?:\/\//i.test(r.locationOrLink)?<a href={r.locationOrLink} target="_blank" rel="noopener noreferrer">{r.locationOrLink}</a>:r.locationOrLink}</td>
          <td data-mobile="wide" data-label="Nhu cầu"><b>{r.budget}</b> {r.note}</td><td data-mobile="state">{states[r.status]}</td><td data-mobile="wide" data-label="Ghi chú xử lý">{r.adminNote}</td>
          <td data-mobile="actions">
            <div className="concierge-row-actions">
              <button type="button" className="concierge-action-btn concierge-action-edit" onClick={()=>setEditing(r)}>
                <Pencil size={14} /> Cập nhật
              </button>
              <button type="button" className="concierge-action-btn concierge-action-delete" disabled={action.isPending} onClick={async()=>{
                const res = await Swal.fire({
                  title: 'Xác nhận xóa yêu cầu',
                  text: 'Xóa vĩnh viễn yêu cầu #' + r.id + '?',
                  icon: 'warning',
                  showCancelButton: true,
                  confirmButtonText: 'Xóa',
                  cancelButtonText: 'Hủy',
                  confirmButtonColor: '#ef4444',
                  cancelButtonColor: '#64748b',
                });
                if(res.isConfirmed) action.mutate({id:r.id});
              }}>
                <Trash2 size={14} /> Xóa
              </button>
            </div>
          </td>
        </tr>)}
        {!list.data.content.length && <tr><td colSpan={7}>Chưa có yêu cầu phù hợp.</td></tr>}</tbody>
      </table></div>}
    <nav className="concierge-pager">
      <button type="button" className="btn btn-outline concierge-btn" disabled={!page} onClick={()=>filter('page',String(page-1))}>
        <ChevronLeft size={15} /> Trước
      </button>
      <span className="concierge-page-info">Trang {page+1} / {list.data?.totalPages || 1}</span>
      <button type="button" className="btn btn-outline concierge-btn" disabled={page+1>=(list.data?.totalPages||1)} onClick={()=>filter('page',String(page+1))}>
        Sau <ChevronRight size={15} />
      </button>
    </nav>
    {editing && <div className="modal-overlay" onClick={()=>setEditing(undefined)}>
      <div className="modal-content contract-modal-shell" style={{ width: 'min(94vw, 520px)', maxWidth: '520px' }} role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        <div className="modal-header contract-modal-header">
          <h3 style={{ margin: 0 }}>Cập nhật yêu cầu #{editing.id}</h3>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={()=>setEditing(undefined)}>
            <X size={16} />
          </button>
        </div>
        <div className="contract-modal-body" style={{ padding: '16px 20px 18px' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>{editing.requesterName} · {editing.contactInfo}</p>
          <label>Trạng thái<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as RequestItem['status']})}>{options}</select></label>
          <label>Ghi chú xử lý<textarea rows={4} maxLength={8000} value={editing.adminNote || ''} onChange={e=>setEditing({...editing,adminNote:e.target.value})}/></label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
            <button type="button" className="btn btn-outline concierge-btn" onClick={()=>setEditing(undefined)}>Đóng</button>
            <button type="button" className="btn btn-primary concierge-btn" disabled={action.isPending} onClick={()=>action.mutate({id:editing.id,item:editing})}>
              <Save size={15} /> Lưu thay đổi
            </button>
          </div>
        </div>
      </div>
    </div>}
  </div>;
}
