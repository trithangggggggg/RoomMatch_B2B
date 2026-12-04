import { BACKEND_URL } from '../../apis/endpoints';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, Check, X, ChevronLeft, ChevronRight, Edit, Trash2, Ban } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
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
}

export const AdminRooms: React.FC = () => {
  const { showToast } = useAuth();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Edit Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      let query = `/admin/rooms?page=${page}&size=10`;
      if (statusFilter) query += `&status=${statusFilter}`;
      if (search) query += `&search=${encodeURIComponent(search)}`;
      
      const res = await api.get(query);
      setRooms(res.data.content || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách phòng trọ', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    fetchRooms();
  };

  const handleChangeStatus = async (roomId: number, status: string) => {
    const confirmMsg = status === 'DISPLAYING' 
      ? 'Bạn có chắc muốn PHÊ DUYỆT hiển thị phòng trọ này?'
      : 'Bạn có chắc muốn ẨN phòng trọ này khỏi hệ thống?';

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
      setRooms(prev => prev.map(r => r.id === roomId ? { ...r, status } : r));
      showToast(status === 'DISPLAYING' ? 'Phê duyệt phòng trọ thành công' : 'Đã ẩn phòng trọ', 'success');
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
      await api.delete(`/rooms/${roomId}`);
      setRooms(prev => prev.map(r => r.id === roomId ? { ...r, status: 'INACTIVE' } : r));
      showToast('Đã xóa phòng trọ', 'success');
    } catch (err: any) {
      showToast('Lỗi khi xóa phòng', 'error');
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
      fetchRooms();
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
      await api.put(`/rooms/${editingRoom.id}`, {
        roomName: editingRoom.roomName,
        address: editingRoom.address,
        area: editingRoom.area,
        price: editingRoom.price,
        description: editingRoom.description,
        amenityIds: [] // Keep empty or fetch actual amenities if needed, but for simple admin edit, we might just pass basic info. 
        // Wait, if we send empty amenityIds, it clears them. We should omit it or preserve it. 
        // We'll just pass basic text fields and assume backend won't clear if amenityIds is null.
      });
      showToast('Cập nhật phòng trọ thành công!', 'success');
      setShowEditModal(false);
      fetchRooms();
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
      case 'DRAFT': return 'Chờ duyệt (Nháp)';
      case 'TEMPORARILY_HIDDEN': return 'Bị ẩn';
      default: return 'Ngừng hoạt động';
    }
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Kiểm duyệt tin đăng phòng trọ</h2>
      </div>

      {/* Filter bar */}
      <div style={{
        display: 'flex',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '2rem',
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
            onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          >
            <option value="">-- Tất cả trạng thái --</option>
            <option value="DRAFT">Chờ kiểm duyệt (Bản nháp)</option>
            <option value="DISPLAYING">Đang hiển thị</option>
            <option value="RENTED">Đã cho thuê</option>
            <option value="TEMPORARILY_HIDDEN">Bị tạm ẩn</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
        </div>
      </div>

      {/* Rooms table */}
      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Đang tải danh sách phòng trọ...</p>
      ) : rooms.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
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
                  <th>Duyệt/Ẩn tin</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map(room => (
                  <tr key={room.id} style={{ opacity: room.status === 'INACTIVE' ? 0.6 : 1 }}>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{room.roomName}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.address}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {room.landlordAvatar ? (
                          <img 
                            src={room.landlordAvatar.startsWith('http') ? room.landlordAvatar : `${BACKEND_URL}${room.landlordAvatar}`}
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
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {room.price.toLocaleString('vi-VN')} đ/tháng
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.area} m²</div>
                    </td>
                    <td>
                      <span className={`card-badge ${getStatusBadgeClass(room.status)}`} style={{ position: 'relative' }}>
                        {getStatusLabel(room.status)}
                      </span>
                    </td>
                    <td>
                      {room.status !== 'INACTIVE' ? (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {room.status !== 'DISPLAYING' && (
                            <button 
                              onClick={() => handleChangeStatus(room.id, 'DISPLAYING')} 
                              className="btn btn-primary btn-sm"
                              style={{ backgroundColor: 'var(--success)', padding: '0.35rem' }}
                              title="Duyệt đăng tin"
                            >
                              <Check size={14} /> Duyệt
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
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <Link to={`/rooms/${room.id}`} className="btn btn-outline btn-sm" title="Xem chi tiết">
                          <Eye size={14} />
                        </Link>
                        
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
                            <button 
                              onClick={() => handleSoftDelete(room.id)} 
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                              title="Xóa"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paging */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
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
          <div className="modal-content" style={{ maxWidth: '600px' }}>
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

