import { uploadRoomFile } from '../../apis/roomMedia';
import { RoomMediaPicker } from '../../components/RoomMediaPicker';
import { LandlordVerificationNotice } from '../../components/LandlordVerificationNotice';
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Home, Eye, Edit, Trash2, Image, ToggleLeft, ToggleRight, Plus, Send, PowerOff, Search, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

const ROOMS_PER_PAGE = 10;

interface Room {
  id: number;
  images?: { id: number }[];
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
  const [requestedPage, setCurrentPage] = useState(1);
  const tableRef = useRef<HTMLDivElement>(null);

  // Image Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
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
    setUploadFiles([]);
    setIsCover(false);
    setSelectedRoomId(roomId);
    setUploadModalOpen(true);
  };

  const handleImageUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || !uploadFiles.length) return;
    setUploadLoading(true);
    const cover = isCover ? uploadFiles.find(file => file.type.startsWith('image/')) : undefined;
    try {
      for (const file of uploadFiles) {
        await uploadRoomFile(selectedRoomId, file, file === cover);
        setUploadFiles(remaining => remaining.slice(1));
        if (file === cover) setIsCover(false);
      }
      showToast('Đã tải ảnh và video lên phòng.', 'success');
      setUploadModalOpen(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Tải tệp thất bại. Bạn có thể thử lại các tệp còn lại.', 'error');
    } finally {
      await fetchRooms();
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

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / ROOMS_PER_PAGE));
  const currentPage = Math.min(requestedPage, totalPages);
  useLayoutEffect(() => {
    if (tableRef.current) tableRef.current.scrollTop = 0;
  }, [currentPage, filterStatus, searchQuery]);

  const currentRooms = filteredRooms.slice((currentPage - 1) * ROOMS_PER_PAGE, currentPage * ROOMS_PER_PAGE);

  if (loading) {
    return <div style={{ color: 'var(--text-muted)' }}>Đang tải danh sách phòng...</div>;
  }

  return (
    <div className="rooms-management">
      <LandlordVerificationNotice status={user?.ekycStatus} />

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
        <div className="landlord-empty">
          <div className="landlord-empty-icon"><Home size={24} /></div>
          <h3>Chưa có phòng trọ</h3>
          <p>Chọn “Đăng phòng trọ mới” để thêm phòng đầu tiên.</p>
        </div>
      ) : (
        <>
          {/* Search and Filter */}
          <div className="rooms-toolbar">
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

          <div className="table-container" ref={tableRef} role="region" aria-label="Danh sách phòng trọ" tabIndex={0}>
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
                {!currentRooms.length && <tr><td colSpan={6}>Không tìm thấy phòng phù hợp.</td></tr>}
                {currentRooms.map((room, index) => (
                  <tr key={room.id} style={{ opacity: room.status === 'INACTIVE' ? 0.6 : 1 }}>
                    <td style={{ textAlign: 'center', fontWeight: 500 }}>
                      {(currentPage - 1) * ROOMS_PER_PAGE + index + 1}
                    </td>
                    <td>
                      <strong className="room-cell-title" title={room.roomName}>{room.roomName}</strong>
                      <span className="room-cell-detail" title={room.address}>
                        Phòng {room.roomNumber || '—'} · Tầng {room.floorNumber ?? '—'} · {room.address}
                      </span>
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
                      <div className="room-actions">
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
                              title="Thêm ảnh và video"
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
            <div className="rooms-pagination">
              <button 
                className="btn btn-outline btn-sm"
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.875rem', color: 'var(--text-heading)', fontWeight: 500 }}>
                Trang {currentPage} / {totalPages}
              </span>
              <button 
                className="btn btn-outline btn-sm"
                onClick={() => setCurrentPage(currentPage + 1)}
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
              <h3 style={{ margin: 0 }}>Thêm ảnh và video cho phòng</h3>
              <button disabled={uploadLoading} onClick={() => setUploadModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
            </div>
            
            <form onSubmit={handleImageUploadSubmit}>
              <div className="modal-body">
                <RoomMediaPicker files={uploadFiles} onChange={setUploadFiles} disabled={uploadLoading}
                  slots={10 - (rooms.find(room => room.id === selectedRoomId)?.images?.length || 0)} />
                <label className="amenity-checkbox-label" style={{ marginTop: '1rem' }}>
                  <input
                    type="checkbox"
                    checked={isCover}
                    onChange={(e) => setIsCover(e.target.checked)}
                    disabled={uploadLoading}
                  />
                  <span>Dùng ảnh đầu tiên trong lần tải này làm ảnh bìa</span>
                </label>
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setUploadModalOpen(false)} disabled={uploadLoading}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={uploadLoading || !uploadFiles.length}>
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
