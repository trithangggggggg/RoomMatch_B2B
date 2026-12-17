import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { CheckCircle, XCircle, Eye, X, BadgeCheck, ChevronLeft, ChevronRight, } from 'lucide-react';
import api, { BACKEND_ORIGIN } from '../../apis/axiosClient';

interface EkycUser {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  idCardFront: string;
  idCardBack: string;
  idCardNumber?: string;
  updatedAt: string;
}

export const AdminEkycReview: React.FC = () => {
  const { showToast } = useAuth();
  const [users, setUsers] = useState<EkycUser[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Modal state
  const [selectedUser, setSelectedUser] = useState<EkycUser | null>(null);

  // Search & Pagination states
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const fetchPending = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/ekyc/pending?size=1000`);
      setUsers(res.data.content || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi lấy dữ liệu', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredUsers = users.filter(u => !tableFilter || (u.idCardFront && u.idCardBack ? "complete" : "missing") === tableFilter).filter(u => 
    u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.phoneNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
  const displayedUsers = filteredUsers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleReview = async (userId: number, action: 'VERIFIED' | 'REJECTED') => {
    try {
      await api.put(`/admin/ekyc/review/${userId}?action=${action}`);
      showToast('Đã xử lý thành công!', 'success');
      fetchPending();
      setSelectedUser(null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi xử lý', 'error');
    }
  };

  const getImageUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    return `${BACKEND_ORIGIN}${url}`;
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Phê duyệt Xác minh danh tính (eKYC)</h2>
      </div>

      {/* Ô tìm kiếm */}
      <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm kiếm theo tên, email, SĐT..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả hồ sơ" options={{ complete: "Đủ hai mặt CCCD", missing: "Thiếu ảnh CCCD" }} />

      {loading ? (
        <TableSkeleton />
      ) : filteredUsers.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', backgroundColor: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <CheckCircle size={48} color="var(--success)" style={{ margin: '0 auto 1rem' }} />
          <h3>Không có yêu cầu nào</h3>
          <p style={{ color: 'var(--text-muted)' }}>Không tìm thấy yêu cầu eKYC nào phù hợp với bộ lọc hoặc từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Họ và Tên</th>
                <th>Thông tin liên hệ</th>
                <th>Thời gian gửi</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedUsers.map(user => (
                <tr key={user.id}>
                  <td data-mobile="title" style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{user.fullName}</td>
                  <td data-label="Liên hệ">
                    <div style={{ fontSize: '0.9rem' }}>SĐT: <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{user.phoneNumber}</span></div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Email: {user.email}</div>
                  </td>
                  <td data-label="Gửi lúc">{new Date(user.updatedAt).toLocaleString('vi-VN')}</td>
                  <td data-mobile="actions">
                    <button 
                      onClick={() => setSelectedUser(user)} 
                      className="btn btn-outline btn-sm"
                    >
                      <Eye size={14} /> Xem & Phê duyệt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '12px' }}>
          <button 
            disabled={currentPage === 1} 
            onClick={() => setCurrentPage(currentPage - 1)}
            className="btn btn-outline btn-sm"
          >
            <ChevronLeft size={16} /> Trước
          </button>
          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            Trang {currentPage} / {totalPages}
          </span>
          <button 
            disabled={currentPage === totalPages} 
            onClick={() => setCurrentPage(currentPage + 1)}
            className="btn btn-outline btn-sm"
          >
            Sau <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Review Modal */}
      {selectedUser && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '620px' }}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BadgeCheck size={22} color="var(--primary)" /> 
                Phê duyệt eKYC - {selectedUser.fullName}
              </h3>
              <button onClick={() => setSelectedUser(null)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <p>Đối chiếu số trên ảnh với số đã khai <strong>{selectedUser.idCardNumber || 'Chưa khai số giấy tờ'}</strong> trước khi duyệt.</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <h4 style={{ marginBottom: '1rem', fontSize: '0.95rem', color: 'var(--text-muted)' }}>Ảnh CMND/CCCD Mặt trước</h4>
                  <div style={{ backgroundColor: '#1e293b', borderRadius: '12px', padding: '0.5rem', height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {selectedUser.idCardFront ? (
                      <img 
                        src={getImageUrl(selectedUser.idCardFront)} 
                        alt="Mặt trước" 
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/400x250?text=Lỗi+tải+ảnh'; }}
                      />
                    ) : (
                      <span style={{ color: '#94a3b8' }}>Không có ảnh</span>
                    )}
                  </div>
                </div>
                <div>
                  <h4 style={{ marginBottom: '1rem', fontSize: '0.95rem', color: 'var(--text-muted)' }}>Ảnh CMND/CCCD Mặt sau</h4>
                  <div style={{ backgroundColor: '#1e293b', borderRadius: '12px', padding: '0.5rem', height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {selectedUser.idCardBack ? (
                      <img 
                        src={getImageUrl(selectedUser.idCardBack)} 
                        alt="Mặt sau" 
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/400x250?text=Lỗi+tải+ảnh'; }}
                      />
                    ) : (
                      <span style={{ color: '#94a3b8' }}>Không có ảnh</span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                <button 
                  onClick={() => handleReview(selectedUser.id, 'REJECTED')}
                  className="btn btn-outline"
                  style={{ color: 'var(--danger)', borderColor: 'var(--danger)', minWidth: '150px' }}
                >
                  <XCircle size={18} /> Từ chối
                </button>
                <button 
                  onClick={() => handleReview(selectedUser.id, 'VERIFIED')}
                  disabled={!selectedUser.idCardNumber || !selectedUser.idCardFront || !selectedUser.idCardBack}
                  className="btn btn-primary"
                  style={{ minWidth: '200px' }}
                >
                  <CheckCircle size={18} /> Duyệt (Cấp Tích Xanh)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
