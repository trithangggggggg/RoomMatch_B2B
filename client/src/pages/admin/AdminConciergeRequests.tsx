import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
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
  return <div className="admin-content">
    <header><h2>Hỗ trợ & Kiểm chứng ({list.data?.totalElements ?? '…'})</h2>
      <button onClick={()=>list.refetch()}>Làm mới</button>
    </header>
    <nav>{Object.entries({'':'Tất cả',...types}).map(([key,label])=><button key={key}
      aria-pressed={(params.get('type')||'')===key} onClick={()=>filter('type',key)}>{label}</button>)}</nav>
    <form onSubmit={e=>{e.preventDefault();filter('search',search.trim());}}>
      <select aria-label="Trạng thái" value={params.get('status')||''} onChange={e=>filter('status',e.target.value)}>
        <option value="">Mọi trạng thái</option>{options}
      </select>
      <select aria-label="Thời gian" value={params.get('days')||'0'} onChange={e=>filter('days',e.target.value)}>
        <option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option>
      </select>
      <input type="search" placeholder="SĐT, tên hoặc địa chỉ" value={search} onChange={e=>setSearch(e.target.value)}/>
      <button className="accent">Tìm kiếm</button>
    </form>
    {list.isPending ? <TableSkeleton/> : list.isError ? <p>Không tải được yêu cầu. Hãy nhấn Làm mới.</p> :
      <div className="table-container"><table className="portal-table">
        <thead><tr>{['Loại yêu cầu','Khách hàng','Khu vực / Link','Nhu cầu','Trạng thái','Ghi chú xử lý','Thao tác'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{list.data.content.map(r=><tr key={r.id}>
          <td><span className={'lead-kind '+r.type}>{types[r.type]}</span><br/>{new Date(r.createdAt).toLocaleString('vi-VN')}</td>
          <td>{r.requesterName || 'Khách'}<br/><a href={'tel:'+r.contactInfo.replace(/[^+0-9]/g,'')}>{r.contactInfo}</a></td>
          <td>{/^https?:\/\//i.test(r.locationOrLink)?<a href={r.locationOrLink} target="_blank" rel="noopener noreferrer">{r.locationOrLink}</a>:r.locationOrLink}</td>
          <td><b>{r.budget}</b> {r.note}</td><td>{states[r.status]}</td><td>{r.adminNote}</td>
          <td><button onClick={()=>setEditing(r)}>Cập nhật</button>
            <button disabled={action.isPending} onClick={()=>{if(confirm('Xóa vĩnh viễn yêu cầu #'+r.id+'?'))action.mutate({id:r.id});}}>Xóa</button></td>
        </tr>)}
        {!list.data.content.length && <tr><td colSpan={7}>Chưa có yêu cầu phù hợp.</td></tr>}</tbody>
      </table></div>}
    <nav><button disabled={!page} onClick={()=>filter('page',String(page-1))}>Trước</button>
      Trang {page+1} / {list.data?.totalPages || 1}
      <button disabled={page+1>=(list.data?.totalPages||1)} onClick={()=>filter('page',String(page+1))}>Sau</button></nav>
    {editing && <div className="modal-overlay"><div className="modal-content" role="dialog" aria-modal="true">
      <h3>Cập nhật yêu cầu #{editing.id}</h3><p>{editing.requesterName} · {editing.contactInfo}</p>
      <label>Trạng thái<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value as RequestItem['status']})}>{options}</select></label>
      <label>Ghi chú xử lý<textarea rows={5} maxLength={8000} value={editing.adminNote || ''} onChange={e=>setEditing({...editing,adminNote:e.target.value})}/></label>
      <button onClick={()=>setEditing(undefined)}>Đóng</button>
      <button className="accent" disabled={action.isPending} onClick={()=>action.mutate({id:editing.id,item:editing})}>Lưu thay đổi</button>
    </div></div>}
  </div>;
}
