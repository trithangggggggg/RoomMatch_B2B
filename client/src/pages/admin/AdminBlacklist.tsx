import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldBan, UnlockKeyhole } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';

interface Identity {
  id: number;
  identityType: 'ID_CARD' | 'BANK_ACCOUNT';
  originalUserId: number;
  maskedPreview: string;
  createdAt: string;
  reason: string;
  bannedByAdmin: string;
}

export function AdminBlacklist() {
  const { showToast } = useAuth();
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const { data, isPending, isError, refetch } = usePortalQuery<PortalPage<Identity>>(
    'blacklist', '/admin/blacklist?size=20&page=' + page);
  const remove = async (item: Identity) => {
    const result = await Swal.fire({
      title: 'Gỡ khóa ' + item.maskedPreview + '?', icon: 'warning',
      text: 'Chỉ định danh này được gỡ. Các định danh khác, tài khoản và tin đăng vẫn giữ nguyên trạng thái.',
      showCancelButton: true, focusCancel: true, cancelButtonText: 'Quay lại', confirmButtonText: 'Gỡ khóa',
    });
    if (!result.isConfirmed) return;
    setBusy(true);
    try {
      await api.delete('/admin/blacklist/' + item.id);
      if (data?.content.length === 1 && page > 0) setPage(page - 1);
      showToast('Đã gỡ khóa định danh.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể gỡ khóa.', 'error');
    } finally { setBusy(false); }
  };
  return <div className="animate-fadeIn">
    <div className="portal-title-row">
      <h2><ShieldBan size={22} /> Định danh bị khóa</h2>
      <Link className="btn btn-outline" to="/admin/users">Quản lý tài khoản</Link>
    </div>
    <p style={{color:'var(--text-muted)',marginBottom:18}}>
      {data?.totalElements ?? 0} định danh · Mỗi dòng là một giấy tờ hoặc tài khoản nhận tiền. Gỡ từng dòng nếu khóa nhầm.
    </p>
    {isPending ? <TableSkeleton /> : isError ? <button className="btn btn-outline" onClick={() => refetch()}>Tải lại</button>
      : !data?.content.length ? <div className="empty-state">Chưa có định danh bị khóa.</div> :
      <div className="table-container"><table className="portal-table">
        <thead><tr>{['Định danh', 'Tài khoản gốc', 'Lý do', 'Người khóa', 'Thời điểm', 'Thao tác'].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{data.content.map(row => <tr key={row.id}>
          <td data-mobile="title"><strong>{row.maskedPreview}</strong><br/>{row.identityType === 'ID_CARD' ? 'CCCD / CMND' : 'Tài khoản ngân hàng'}</td>
          <td data-label="Tài khoản gốc">#{row.originalUserId}</td>
          <td data-mobile="wide" data-label="Lý do" style={{whiteSpace:'normal', overflowWrap:'anywhere', maxWidth:360}}>{row.reason}</td>
          <td data-label="Người khóa">{row.bannedByAdmin}</td><td data-label="Thời điểm">{new Date(row.createdAt).toLocaleString('vi-VN')}</td>
          <td data-mobile="actions"><button className="btn btn-outline btn-sm" disabled={busy} onClick={() => remove(row)}>
            <UnlockKeyhole size={14} /> Gỡ khóa
          </button></td>
        </tr>)}</tbody>
      </table></div>}
    {data && data.totalPages > 1 && <div style={{display:'flex',alignItems:'center',gap:12,marginTop:16}}>
      <button className="btn btn-outline btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</button>
      Trang {page + 1} / {data.totalPages}
      <button className="btn btn-outline btn-sm" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Sau</button>
    </div>}
  </div>;
}
