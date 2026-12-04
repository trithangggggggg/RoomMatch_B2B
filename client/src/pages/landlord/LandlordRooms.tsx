import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, Edit, Trash2, Image, ToggleLeft, ToggleRight, Plus, Send, PowerOff, Search, ChevronLeft, ChevronRight, Download, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Room {
  id: number;
  roomName: string;
  address: string;
  area: number;
  price: number;
  status: string;
  floorNumber?: number;
  roomNumber?: string;
}

export const LandlordRooms: React.FC = () => {
  const { showToast, user } = useAuth();
  const navigate = useNavigate();
  
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  
  // Search and Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 7;

  // Image Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isCover, setIsCover] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);

  const fetchRooms = async () => {
    try {
      const res = await api.get('/rooms/my-listings?size=100');
      setRooms(res.data.content || []);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách phòng', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleDeleteRoom = async (id: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận',
      text: 'Bạn có chắc chắn muốn ngừng hoạt động phòng trọ này?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.delete(`/rooms/${id}`);
      showToast('Ngừng hoạt động phòng trọ thành công', 'success');
      setRooms(rooms.map(room => room.id === id ? { ...room, status: 'INACTIVE' } : room));
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể ngừng hoạt động phòng trọ', 'error');
    }
  };

  const handleCreateRoomClick = () => {
    if (user?.ekycStatus !== 'VERIFIED') {
      Swal.fire({
        title: 'Yêu cầu xác minh danh tính (eKYC)',
        text: 'Tài khoản của bạn chưa được xác minh eKYC. Vui lòng xác minh eKYC trước khi đăng tin phòng trọ.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Xác minh ngay',
        cancelButtonText: 'Đóng',
        customClass: { popup: 'swal-popup' }
      }).then((result) => {
        if (result.isConfirmed) {
          navigate('/landlord/profile');
        }
      });
      return;
    }
    navigate('/landlord/rooms/new');
  };

  const handleExportExcel = async () => {
    try {
      showToast('Đang xuất danh sách phòng...', 'info');
      const response = await api.get('/rooms/landlord/export', {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Danh_sach_phong.xlsx');
      document.body.appendChild(link);
      link.click();
      
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      showToast('Xuất Excel thành công', 'success');
    } catch (err) {
      showToast('Không thể xuất file Excel', 'error');
    }
  };

  const handleChangeStatus = async (roomId: number, _currentStatus: string, nextStatus: string) => {
    let confirmMsg = '';
    if (nextStatus === 'INACTIVE') confirmMsg = 'Bạn có chắc chắn muốn ngừng kinh doanh phòng này? Phòng sẽ không thể khôi phục trạng thái cũ.';
    
    if (confirmMsg) {
      const result = await Swal.fire({
        title: 'Cảnh báo',
        text: confirmMsg,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Đồng ý',
        cancelButtonText: 'Hủy'
      });
      if (!result.isConfirmed) return;
    }

    try {
      const res = await api.put(`/rooms/${roomId}/status?status=${nextStatus}`);
      setRooms(prev => prev.map(r => r.id === roomId ? { ...r, status: res.data.status } : r));
      showToast('Đã cập nhật trạng thái phòng', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Đổi trạng thái thất bại', 'error');
    }
  };

  const handleOpenUploadModal = (roomId: number) => {
    setSelectedRoomId(roomId);
    setUploadModalOpen(true);
  };

  const handleImageUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !uploadFile) {
      showToast('Vui lòng chọn một tệp hình ảnh', 'warning');
      return;
    }

    setUploadLoading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('isCover', String(isCover));

    try {
      await api.post(`/rooms/${selectedRoomId}/images`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      showToast('Tải lên hình ảnh thành công', 'success');
      setUploadModalOpen(false);
      setUploadFile(null);
      setIsCover(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Tải ảnh thất bại', 'error');
    } finally {
      setUploadLoading(false);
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
      case 'RENTED': return 'Đã cho thuê';
      case 'DRAFT': return 'Bản nháp';
      case 'TEMPORARILY_HIDDEN': return 'Tạm ẩn';
      default: return 'Ngừng hoạt động';
    }
  };

  const handleFilterChange = (status: string) => {
    setFilterStatus(status);
    setCurrentPage(1); // Reset page on filter
  };

  const filteredRooms = rooms
    .filter(r => filterStatus === 'ALL' || r.status === filterStatus)
    .filter(r => r.roomName.toLowerCase().includes(searchQuery.toLowerCase()) || r.address.toLowerCase().includes(searchQuery.toLowerCase()));

  const totalPages = Math.ceil(filteredRooms.length / ITEMS_PER_PAGE);
  const currentRooms = filteredRooms.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  if (loading) {
    return <div style={{ color: 'var(--text-muted)' }}>Đang tải danh sách phòng...</div>;
  }

  return (
    <div>
      {user?.ekycStatus !== 'VERIFIED' && (
        <div style={{ backgroundColor: user?.ekycStatus === 'PENDING' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${user?.ekycStatus === 'PENDING' ? 'var(--warning)' : 'var(--danger)'}`, borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShieldAlert color={user?.ekycStatus === 'PENDING' ? 'var(--warning)' : 'var(--danger)'} size={24} />
            <div>
              <strong style={{ color: user?.ekycStatus === 'PENDING' ? 'var(--warning)' : 'var(--danger)', fontSize: '0.95rem' }}>
                {user?.ekycStatus === 'PENDING' ? '⏳ Hồ sơ eKYC đang chờ Admin kiểm duyệt' : '⚠️ Tài khoản chưa hoàn tất xác minh eKYC & Khai báo'}
              </strong>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {user?.ekycStatus === 'PENDING' 
                  ? 'Hồ sơ CCCD của bạn đã gửi lên hệ thống thành công. Admin sẽ kiểm duyệt và cấp quyền đăng tin phòng trọ cho bạn.'
                  : 'Vui lòng khai báo eKYC (ảnh 2 mặt CCCD) và Tài khoản Ngân hàng để được Admin cấp quyền đăng phòng trọ.'}
              </p>
            </div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/landlord/profile')}>
            {user?.ekycStatus === 'PENDING' ? 'Xem lại hồ sơ' : 'Khai báo ngay'}
          </button>
        </div>
      )}

      <div className="portal-title-row">
        <h2>Quản lý phòng trọ</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-outline" onClick={handleExportExcel}>
            <Download size={16} /> Xuất Excel
          </button>
          <button onClick={handleCreateRoomClick} className="btn btn-primary">
            <Plus size={16} /> Đăng phòng trọ mới
          </button>
        </div>
      </div>

      {rooms.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Bạn chưa đăng tin phòng trọ nào. Click "Đăng phòng trọ mới" để bắt đầu.
        </div>
      ) : (
        <>
          {/* Search and Filter */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Search Bar */}
            <div style={{ position: 'relative', flex: '1', minWidth: '250px', maxWidth: '400px' }}>
              <input
                type="text"
                placeholder="Tìm kiếm phòng theo tên hoặc địa chỉ..."
                className="input-control"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                style={{ paddingLeft: '2.5rem' }}
              />
              <Search size={18} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            </div>

            {/* Select Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500 }}>Trạng thái:</span>
              <select 
                className="input-control" 
                style={{ width: 'auto', padding: '0.5rem 2rem 0.5rem 1rem', cursor: 'pointer', appearance: 'auto' }}
                value={filterStatus}
                onChange={(e) => handleFilterChange(e.target.value)}
              >
                <option value="ALL">Tất cả ({rooms.length})</option>
                <option value="DISPLAYING">Đang hiển thị ({rooms.filter(r => r.status === 'DISPLAYING').length})</option>
                <option value="DRAFT">Bản nháp ({rooms.filter(r => r.status === 'DRAFT').length})</option>
                <option value="RENTED">Đã cho thuê ({rooms.filter(r => r.status === 'RENTED').length})</option>
                <option value="TEMPORARILY_HIDDEN">Tạm ẩn ({rooms.filter(r => r.status === 'TEMPORARILY_HIDDEN').length})</option>
              </select>
            </div>
          </div>

          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th style={{ width: '60px', textAlign: 'center' }}>STT</th>
                  <th>Tên phòng</th>
                  <th>Diện tích</th>
                  <th>Giá thuê</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {currentRooms.map((room, index) => (
                  <tr key={room.id} style={{ opacity: room.status === 'INACTIVE' ? 0.6 : 1 }}>
                    <td style={{ textAlign: 'center', fontWeight: 500 }}>
                      {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{room.roomName}</span>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginTop: '2px', fontWeight: 500 }}>
                        Số phòng: {room.roomNumber || '—'} | Tầng: {room.floorNumber || '—'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.address}</div>
                    </td>
                    <td>{room.area} m²</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {room.price.toLocaleString('vi-VN')} đ
                    </td>
                    <td>
                      <span className={`card-badge ${getStatusBadgeClass(room.status)}`} style={{ position: 'relative' }}>
                        {getStatusLabel(room.status)}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <Link to={`/rooms/${room.id}`} className="btn btn-outline btn-sm" title="Xem công khai">
                          <Eye size={14} />
                        </Link>
                        
                        {room.status !== 'INACTIVE' && (
                          <>
                            <Link to={`/landlord/rooms/edit/${room.id}`} className="btn btn-outline btn-sm" title="Chỉnh sửa">
                              <Edit size={14} />
                            </Link>
                            
                            <button 
                              onClick={() => handleOpenUploadModal(room.id)}
                              className="btn btn-outline btn-sm" 
                              style={{ color: 'var(--info)' }}
                              title="Tải ảnh phòng"
                            >
                              <Image size={14} />
                            </button>

                            {/* Nút hành động theo trạng thái */}
                            {room.status === 'DRAFT' && (
                              <>
                                <button onClick={() => handleChangeStatus(room.id, room.status, 'DISPLAYING')} className="btn btn-outline btn-sm" style={{ color: 'var(--success)' }} title="Đăng công khai">
                                  <Send size={14} />
                                </button>
                                <button onClick={() => handleDeleteRoom(room.id)} className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} title="Xóa vĩnh viễn">
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}

                            {room.status === 'DISPLAYING' && (
                              <>
                                <button onClick={() => handleChangeStatus(room.id, room.status, 'TEMPORARILY_HIDDEN')} className="btn btn-outline btn-sm" style={{ color: 'var(--warning)' }} title="Tạm ẩn tin đăng">
                                  <ToggleLeft size={14} />
                                </button>
                                <button onClick={() => handleChangeStatus(room.id, room.status, 'INACTIVE')} className="btn btn-outline btn-sm" style={{ color: 'var(--text-muted)' }} title="Ngừng kinh doanh">
                                  <PowerOff size={14} />
                                </button>
                              </>
                            )}

                            {room.status === 'TEMPORARILY_HIDDEN' && (
                              <>
                                <button onClick={() => handleChangeStatus(room.id, room.status, 'DISPLAYING')} className="btn btn-outline btn-sm" style={{ color: 'var(--success)' }} title="Hiển thị lại tin đăng">
                                  <ToggleRight size={14} />
                                </button>
                                <button onClick={() => handleDeleteRoom(room.id)} className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} title="Xóa vĩnh viễn">
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1.5rem', marginBottom: '1.5rem' }}>
              <button 
                className="btn btn-outline btn-sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.875rem', color: 'var(--text-heading)', fontWeight: 500 }}>
                Trang {currentPage} / {totalPages}
              </span>
              <button 
                className="btn btn-outline btn-sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Sau <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Image upload modal */}
      {uploadModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Tải ảnh lên phòng trọ</h3>
              <button onClick={() => setUploadModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
            </div>
            
            <form onSubmit={handleImageUploadSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="file-image">Chọn file ảnh</label>
                  <input
                    type="file"
                    id="file-image"
                    className="input-control"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        setUploadFile(e.target.files[0]);
                      }
                    }}
                    disabled={uploadLoading}
                    required
                  />
                </div>
                
                <label className="amenity-checkbox-label" style={{ marginTop: '1rem' }}>
                  <input
                    type="checkbox"
                    checked={isCover}
                    onChange={(e) => setIsCover(e.target.checked)}
                    disabled={uploadLoading}
                  />
                  <span>Đặt làm ảnh bìa chính</span>
                </label>
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setUploadModalOpen(false)} disabled={uploadLoading}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={uploadLoading}>
                  {uploadLoading ? 'Đang tải lên...' : 'Tải lên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
