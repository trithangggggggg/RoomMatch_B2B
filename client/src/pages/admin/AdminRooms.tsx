import { RowActions } from './RowActions';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, Check, X, ChevronLeft, ChevronRight, Edit, Trash2, Ban } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api, { BACKEND_ORIGIN } from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Room {
  id: number;
  landlordId: number;
  landlordName: string;
  landlordAvatar?: string;
  roomName: string;
  address: string;
  area: number;
  price: number;
  description: string;
  status: string;
  hiddenByAdmin?: boolean;
}

export const AdminRooms: React.FC = () => {
  const { showToast } = useAuth();

  const [params, setParams] = useSearchParams();
  const statusFilter = params.get('status') || '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  // Edit Modal
  const initialRoom = useLocation().state?.editRoom as Room | undefined;
  const [showEditModal, setShowEditModal] = useState(Boolean(initialRoom));
  const [editingRoom, setEditingRoom] = useState<Room | null>(initialRoom ?? null);
  const [formLoading, setFormLoading] = useState(false);

  const [submittedSearch, setSubmittedSearch] = useState('');
  let query = `/admin/rooms?page=${page}&size=10`;
  if (statusFilter) query += `&status=${statusFilter}`;
  if (submittedSearch) query += `&search=${encodeURIComponent(submittedSearch)}`;
  const { data, isPending: loading } = usePortalQuery<PortalPage<Room>>('rooms', query);
  const rooms = data?.content ?? [];
  const totalPages = data?.totalPages || 1;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setSubmittedSearch(search);
  };

  const handleChangeStatus = async (roomId: number, status: string) => {
    const confirmMsg = status === 'RELEASE'
      ? 'Chủ trọ có thể tự đăng lại sau khi gỡ hạn chế. Tin sẽ vẫn tạm ẩn.'
      : 'Ẩn tin khỏi tìm kiếm? Chủ trọ sẽ nhận thông báo và không thể tự mở lại khi còn bị hạn chế.';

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
      await api.put(`/admin/rooms/${roomId}/status?status=${status}`);
      showToast(status === 'RELEASE' ? 'Đã gỡ hạn chế cho chủ trọ' : 'Đã ẩn phòng trọ', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Thao tác thất bại', 'error');
    }
  };

  const handleSoftDelete = async (roomId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa',
      text: 'Bạn có chắc muốn XÓA vĩnh viễn tin đăng này (Ngừng hoạt động)?',
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.put(`/admin/rooms/${roomId}/status?status=INACTIVE`);
      showToast('Đã xóa phòng trọ', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xóa phòng', 'error');
    }
  };

  const handleBanLandlord = async (roomId: number, landlordName: string) => {
    const result = await Swal.fire({
      title: 'Khóa tài khoản chủ trọ?',
      text: `Hành động này sẽ XÓA bài đăng này và KHÓA vĩnh viễn tài khoản của chủ trọ ${landlordName}. Bạn có chắc chắn?`,
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Khóa tài khoản',
      confirmButtonColor: 'var(--danger)',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.delete(`/admin/rooms/${roomId}/ban-landlord`);
      showToast('Đã xóa phòng trọ và khóa tài khoản chủ trọ', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xử lý', 'error');
    }
  };

  const openEditModal = (room: Room) => {
    setEditingRoom({ ...room });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom) return;
    setFormLoading(true);
    try {
      await api.patch(`/admin/rooms/${editingRoom.id}`, {
        roomName: editingRoom.roomName,
        address: editingRoom.address,
        area: editingRoom.area,
        price: editingRoom.price,
        description: editingRoom.description,
      });
      showToast('Cập nhật phòng trọ thành công!', 'success');
      setShowEditModal(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi cập nhật phòng', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'DISPLAYING': return 'badge-displaying';
      case 'RENTED': return 'badge-rented';
      case 'DRAFT': return 'badge-draft';
      case 'TEMPORARILY_HIDDEN': return 'badge-hidden';
      default: return 'badge-rented';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'DISPLAYING': return 'Đang hiển thị';
      case 'RENTED': return 'Đã thuê';
      case 'DRAFT': return 'Bản nháp';
      case 'TEMPORARILY_HIDDEN': return 'Tạm ẩn';
      default: return 'Ngừng hoạt động';
    }
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Quản lý tin đăng phòng trọ</h2>
      </div>

      {/* Filter bar */}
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
          <input
            type="text"
            className="input-control"
            placeholder="Tìm kiếm theo Tên phòng, Địa chỉ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">Tìm</button>
        </form>

        <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
          <select
            className="input-control"
            value={statusFilter}
            onChange={(e) => { setParams(e.target.value ? { status: e.target.value } : {}); setPage(0); }}
          >
            <option value="">-- Tất cả trạng thái --</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="DISPLAYING">Đang hiển thị</option>
            <option value="RENTED">Đã cho thuê</option>
            <option value="TEMPORARILY_HIDDEN">Bị tạm ẩn</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
        </div>
      </div>

      {/* Rooms table */}
      {loading ? (
        <TableSkeleton />
      ) : rooms.length === 0 ? (
        <div style={{ padding: '16px', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Không tìm thấy phòng trọ nào.
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Tên phòng trọ</th>
                  <th>Chủ trọ</th>
                  <th>Giá / Diện tích</th>
                  <th>Trạng thái</th>
                  <th>Kiểm soát hiển thị</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map(room => (
                  <tr key={room.id} style={{ opacity: room.status === 'INACTIVE' ? 0.6 : 1 }}>
                    <td data-mobile="title">
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{room.roomName}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.address}</div>
                    </td>
                    <td data-label="Chủ trọ">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {room.landlordAvatar ? (
                          <img 
                            src={room.landlordAvatar.startsWith('http') ? room.landlordAvatar : `${BACKEND_ORIGIN}${room.landlordAvatar}`} 
                            alt={room.landlordName} 
                            style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }} 
                          />
                        ) : (
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.8rem' }}>
                            {room.landlordName ? room.landlordName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <span style={{ fontWeight: 500 }}>{room.landlordName}</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: #{room.landlordId}</div>
                    </td>
                    <td data-label="Giá và diện tích">
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {room.price.toLocaleString('vi-VN')} đ/tháng
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.area} m²</div>
                    </td>
                    <td data-mobile="state">
                      <span className={`card-badge ${getStatusBadgeClass(room.status)}`} style={{ position: 'relative' }}>
                        {room.hiddenByAdmin ? 'Sàn đã ẩn tin' : getStatusLabel(room.status)}
                      </span>
                    </td>
                    <td data-mobile="actions">
                      {room.status !== 'INACTIVE' ? (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {room.hiddenByAdmin && (
                            <button 
                              onClick={() => handleChangeStatus(room.id, 'RELEASE')}
                              className="btn btn-primary btn-sm"
                              style={{ backgroundColor: 'var(--success)', padding: '0.35rem' }}
                              title="Cho phép chủ trọ tự đăng lại"
                            >
                              <Check size={14} /> Gỡ hạn chế
                            </button>
                          )}
                          {room.status === 'DISPLAYING' && (
                            <button 
                              onClick={() => handleChangeStatus(room.id, 'TEMPORARILY_HIDDEN')} 
                              className="btn btn-danger btn-sm"
                              style={{ padding: '0.35rem' }}
                              title="Ẩn bài vi phạm"
                            >
                              <X size={14} /> Ẩn tin
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Đã xóa</span>
                      )}
                    </td>
                    <td data-mobile="actions">
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <Link to={`/rooms/${room.id}`} className="btn btn-outline btn-sm" title="Xem chi tiết">
                          <Eye size={14} />
                        </Link>
                        {room.status !== 'INACTIVE' && <RowActions>
                        
                        {room.status !== 'INACTIVE' && (
                          <>
                            <button 
                              onClick={() => openEditModal(room)} 
                              className="btn btn-outline btn-sm"
                              title="Sửa"
                            >
                              <Edit size={14} />
                            </button>
                            <button 
                              onClick={() => handleBanLandlord(room.id, room.landlordName)} 
                              className="btn btn-outline btn-sm"
                              title="Xóa & Khóa Chủ trọ"
                              style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                            >
                              <Ban size={14} />
                            </button>
                            {room.hiddenByAdmin && <button
                              onClick={() => handleSoftDelete(room.id)}
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                              title="Xóa"
                            >
                              <Trash2 size={14} />
                            </button>}
                          </>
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

      {/* Edit Modal */}
      {showEditModal && editingRoom && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Chỉnh sửa tin đăng #{editingRoom.id}</h3>
              <button onClick={() => setShowEditModal(false)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Tên phòng trọ *</label>
                  <input type="text" className="input-control" required value={editingRoom.roomName} onChange={e => setEditingRoom({...editingRoom, roomName: e.target.value})} disabled={formLoading} />
                </div>
                <div className="form-group">
                  <label>Địa chỉ *</label>
                  <input type="text" className="input-control" required value={editingRoom.address} onChange={e => setEditingRoom({...editingRoom, address: e.target.value})} disabled={formLoading} />
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Giá thuê (VNĐ) *</label>
                    <input type="number" min={0} className="input-control" required value={editingRoom.price} onChange={e => setEditingRoom({...editingRoom, price: Number(e.target.value)})} disabled={formLoading} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Diện tích (m²) *</label>
                    <input type="number" min={0} className="input-control" required value={editingRoom.area} onChange={e => setEditingRoom({...editingRoom, area: Number(e.target.value)})} disabled={formLoading} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Mô tả chi tiết</label>
                  <textarea rows={4} className="input-control" required value={editingRoom.description || ''} onChange={e => setEditingRoom({...editingRoom, description: e.target.value})} disabled={formLoading} />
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

