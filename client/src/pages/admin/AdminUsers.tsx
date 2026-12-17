import { RowActions } from './RowActions';
import { ShieldBan } from 'lucide-react';
import { ReputationPanel } from '../../components/Reputation';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState } from 'react';
import { useAuth } from '../../store/AuthContext';
import { ToggleLeft, ToggleRight, Search, ChevronLeft, ChevronRight, Plus, Edit, Eye, Trash2, X } from 'lucide-react';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { useLocation } from 'react-router-dom';

interface User {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: string;
  reputationScore: number;
  status: string;
}

export const AdminUsers: React.FC = () => {
  const { user: currentUser, showToast } = useAuth();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(0);

  // Modals state
  const [viewUser, setViewUser] = useState<User | null>(null);
  
  const openCreate = useLocation().state?.create === true;
  const [showCreateModal, setShowCreateModal] = useState(openCreate);
  const [showEditModal, setShowEditModal] = useState(false);
  
  const [formData, setFormData] = useState({
    id: 0,
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'TENANT'
  });
  const [formLoading, setFormLoading] = useState(false);

  const [submittedSearch, setSubmittedSearch] = useState('');
  let query = `/admin/users?page=${page}&size=10`;
  if (submittedSearch) query += `&search=${encodeURIComponent(submittedSearch)}`;
  if (roleFilter) query += `&role=${roleFilter}`;
  const { data, isPending: loading } = usePortalQuery<PortalPage<User>>('users', query);
  const users = data?.content ?? [];
  const totalPages = data?.totalPages || 1;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setSubmittedSearch(search);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.post('/admin/users', formData);
      showToast('Tạo tài khoản mới thành công!', 'success');
      setShowCreateModal(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi tạo tài khoản', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.put(`/admin/users/${formData.id}`, {
        fullName: formData.fullName,
        phoneNumber: formData.phoneNumber,
        role: formData.role
      });
      showToast('Cập nhật tài khoản thành công!', 'success');
      setShowEditModal(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi cập nhật tài khoản', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const openCreateModal = () => {
    setFormData({ id: 0, fullName: '', email: '', phoneNumber: '', password: '', role: 'TENANT' });
    setShowCreateModal(true);
  };

  const openEditModal = (u: User) => {
    setFormData({ id: u.id, fullName: u.fullName, email: u.email, phoneNumber: u.phoneNumber, password: '', role: u.role });
    setShowEditModal(true);
  };

  const banIdentity = async (u: User) => {
    const result = await Swal.fire({
      title: 'Khóa định danh vĩnh viễn?',
      text: 'Tài khoản #' + u.id + ' của ' + u.fullName + ' sẽ bị khóa, toàn bộ phòng bị ẩn. CCCD và tài khoản ngân hàng đã lưu sẽ bị chặn dùng lại.',
      icon: 'warning', input: 'textarea', inputLabel: 'Lý do đã xác minh (không nhập số giấy tờ hay tài khoản)',
      inputAttributes: { maxlength: '1000' }, inputValidator: v => !v.trim() ? 'Vui lòng nhập lý do khóa' : undefined,
      showCancelButton: true, cancelButtonText: 'Quay lại', confirmButtonText: 'Khóa định danh',
      confirmButtonColor: '#b92332', focusCancel: true,
    });
    if (!result.isConfirmed) return;
    try {
      await api.post('/admin/users/' + u.id + '/ban-identity', {reason:result.value.trim()});
      showToast('Đã khóa định danh và ẩn các phòng.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể khóa định danh.', 'error');
    }
  };

  const handleToggleLockUser = async (user: User) => {
    if (currentUser?.id === user.id) {
      showToast('Không thể tự khóa tài khoản Admin của chính bạn', 'warning');
      return;
    }

    const nextStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    const confirmMsg = nextStatus === 'LOCKED' 
      ? `Bạn có chắc muốn KHÓA tài khoản của ${user.fullName}?`
      : `Bạn có muốn MỞ KHÓA tài khoản của ${user.fullName}?`;

    const result = await Swal.fire({
      title: 'Xác nhận',
      text: confirmMsg,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;

    try {
      await api.put(`/admin/users/${user.id}/status?status=${nextStatus}`);
      showToast(`Đã ${nextStatus === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản thành công`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Thao tác thất bại', 'error');
    }
  };

  const handleSoftDelete = async (user: User) => {
    if (currentUser?.id === user.id) {
      showToast('Không thể xóa tài khoản của chính bạn', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Xác nhận xóa mềm',
      text: `Bạn có chắc muốn XÓA MỀM tài khoản của ${user.fullName}?`,
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;

    try {
      await api.put(`/admin/users/${user.id}/status?status=SOFT_DELETED`);
      showToast('Đã xóa mềm tài khoản', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Thao tác thất bại', 'error');
    }
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Quản lý tài khoản người dùng</h2>
        <button onClick={openCreateModal} className="btn btn-primary">
          <Plus size={16} /> Thêm tài khoản mới
        </button>
      </div>

      {/* Filter and Search */}
      <div className="mobile-filters" style={{
        display: 'flex',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '12px',
        alignItems: 'end',
        backgroundColor: 'var(--bg-card)',
        padding: '1.25rem',
        borderRadius: '12px',
        border: '1px solid var(--border-color)'
      }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: 2, minWidth: '280px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input-control"
              style={{ paddingLeft: '2.5rem' }}
              placeholder="Tìm kiếm theo Tên, Email, SĐT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">Tìm</button>
        </form>

        <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
          <select
            className="input-control"
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}
          >
            <option value="">-- Tất cả vai trò --</option>
            <option value="TENANT">Người thuê trọ</option>
            <option value="LANDLORD">Chủ trọ</option>
            <option value="ADMIN">Quản trị viên</option>
          </select>
        </div>
      </div>

      {/* Users table */}
      {loading ? (
        <TableSkeleton />
      ) : users.length === 0 ? (
        <div style={{ padding: '16px', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Không tìm thấy tài khoản người dùng nào.
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Tên người dùng</th>
                  <th>Số điện thoại</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Khóa/Kích hoạt</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ opacity: u.status === 'SOFT_DELETED' ? 0.5 : 1 }}>
                    <td data-mobile="title">
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{u.fullName}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</div>
                    </td>
                    <td data-label="Điện thoại">{u.phoneNumber}{u.role === 'LANDLORD' && <div style={{color:u.reputationScore < 40 ? 'var(--danger)' : 'var(--text-muted)'}}>Uy tín {u.reputationScore}/100</div>}</td>
                    <td data-label="Vai trò">
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        backgroundColor: u.role === 'ADMIN' ? 'var(--danger-glow)' : u.role === 'LANDLORD' ? 'var(--warning-glow)' : 'var(--primary-glow)',
                        color: u.role === 'ADMIN' ? 'var(--danger)' : u.role === 'LANDLORD' ? 'var(--warning)' : 'var(--primary)',
                        borderRadius: '4px'
                      }}>
                        {u.role}
                      </span>
                    </td>
                    <td data-mobile="state">
                      <span className={`card-badge ${u.status === 'ACTIVE' ? 'badge-displaying' : u.status === 'LOCKED' ? 'badge-rented' : u.status === 'PENDING' ? 'badge-draft' : 'badge-hidden'}`} style={{ position: 'relative' }}>
                        {u.status === 'ACTIVE' ? 'Hoạt động' : u.status === 'LOCKED' ? 'Bị khóa' : u.status === 'PENDING' ? 'Chờ xác thực' : 'Đã xóa'}
                      </span>
                    </td>
                    <td data-mobile="actions">
                      {u.status !== 'SOFT_DELETED' ? (
                        <button 
                          disabled={currentUser?.id === u.id}
                          onClick={() => handleToggleLockUser(u)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: currentUser?.id === u.id ? 'not-allowed' : 'pointer',
                            color: u.status === 'ACTIVE' ? 'var(--success)' : 'var(--text-muted)'
                          }}
                          title={u.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Kích hoạt tài khoản'}
                        >
                          {u.status === 'ACTIVE' ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>_</span>
                      )}
                    </td>
                    <td data-mobile="actions">
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button 
                          onClick={() => setViewUser(u)} 
                          className="btn btn-outline btn-sm"
                          title="Xem chi tiết"
                        >
                          <Eye size={14} />
                        </button>
                        {u.status !== 'SOFT_DELETED' && <RowActions>
                        {u.role !== 'ADMIN' && currentUser?.id !== u.id && <button className="btn btn-outline btn-sm"
                          title="Khóa định danh vĩnh viễn" aria-label="Khóa định danh vĩnh viễn"
                          style={{color:'var(--danger)'}} onClick={() => banIdentity(u)}>
                          <ShieldBan size={14} />
                        </button>}
                        
                        {u.status !== 'SOFT_DELETED' && (
                          <button 
                            onClick={() => openEditModal(u)} 
                            className="btn btn-outline btn-sm"
                            title="Sửa"
                          >
                            <Edit size={14} />
                          </button>
                        )}
                        
                        {u.status !== 'SOFT_DELETED' && currentUser?.id !== u.id && (
                          <button 
                            onClick={() => handleSoftDelete(u)} 
                            className="btn btn-outline btn-sm"
                            style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                            title="Xóa mềm"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </RowActions>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paging */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '12px' }}>
              <button 
                disabled={page === 0} 
                onClick={() => setPage(page - 1)}
                className="btn btn-outline btn-sm"
              >
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Trang {page + 1} / {totalPages}
              </span>
              <button 
                disabled={page >= totalPages - 1} 
                onClick={() => setPage(page + 1)}
                className="btn btn-outline btn-sm"
              >
                Sau <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* View Details Modal */}
      {viewUser && (
        <div className="modal-overlay">
          <div className="modal-content contract-modal-shell" style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h3>Chi tiết Tài khoản</h3>
              <button onClick={() => setViewUser(null)} className="close-btn" aria-label="Đóng"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>ID:</span>
                <span style={{ fontWeight: 600 }}>#{viewUser.id}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Họ và tên:</span>
                <span style={{ fontWeight: 600 }}>{viewUser.fullName}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                <span style={{ fontWeight: 600 }}>{viewUser.email}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Số điện thoại:</span>
                <span style={{ fontWeight: 600 }}>{viewUser.phoneNumber}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Vai trò:</span>
                <span style={{ fontWeight: 600 }}>{viewUser.role}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Trạng thái:</span>
                <span style={{ fontWeight: 600 }}>{viewUser.status}</span>
              </div>
              {viewUser.role === 'LANDLORD' && <ReputationPanel ownerId={viewUser.id} />}
              {viewUser.role !== 'ADMIN' && <button className="btn btn-outline" style={{color:'var(--danger)'}}
                onClick={() => { setViewUser(null); void banIdentity(viewUser); }}>Khóa định danh vĩnh viễn</button>}
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3>Thêm tài khoản mới</h3>
              <button onClick={() => setShowCreateModal(false)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Họ và tên *</label>
                  <input type="text" className="input-control" required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" className="input-control" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Số điện thoại *</label>
                  <input type="tel" className="input-control" required value={formData.phoneNumber} onChange={e => setFormData({...formData, phoneNumber: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Mật khẩu *</label>
                  <input type="password" className="input-control" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Vai trò *</label>
                  <select className="input-control" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} disabled={formLoading}>
                    <option value="TENANT">Người thuê trọ</option>
                    <option value="LANDLORD">Chủ trọ</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowCreateModal(false)} disabled={formLoading}>Hủy</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={formLoading}>{formLoading ? 'Đang tạo...' : 'Tạo tài khoản'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3>Chỉnh sửa tài khoản #{formData.id}</h3>
              <button onClick={() => setShowEditModal(false)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Họ và tên *</label>
                  <input type="text" className="input-control" required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Email (Không thể sửa)</label>
                  <input type="email" className="input-control" disabled value={formData.email} />
                </div>
                <div className="form-group">
                  <label>Số điện thoại *</label>
                  <input type="tel" className="input-control" required value={formData.phoneNumber} onChange={e => setFormData({...formData, phoneNumber: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Vai trò *</label>
                  <select className="input-control" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} disabled={formLoading}>
                    <option value="TENANT">Người thuê trọ</option>
                    <option value="LANDLORD">Chủ trọ</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowEditModal(false)} disabled={formLoading}>Hủy</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={formLoading}>{formLoading ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

