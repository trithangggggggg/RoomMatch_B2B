import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Search, ChevronLeft, ChevronRight, Eye, Trash2, X, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Review {
  id: number;
  tenant: {
    fullName: string;
    email: string;
  };
  room: {
    id: number;
    roomName: string;
  };
  rating: number;
  comment: string;
  replyContent?: string;
  createdAt: string;
  repliedAt?: string;
}

export const AdminReviews: React.FC = () => {
  const { showToast } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Search
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const latestRequest = React.useRef(0);
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal Xem chi tiết
  const [viewReview, setViewReview] = useState<Review | null>(null);

  const fetchReviews = React.useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      let query = `/admin/reviews?page=${page}&size=10`;
      if (appliedSearch) query += `&search=${encodeURIComponent(appliedSearch)}`;
      if (ratingFilter) query += `&rating=${ratingFilter}`;
      const res = await api.get(query);
      if (request !== latestRequest.current) return;
      setReviews(res.data.content || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error(err);
      showToast('Không thể tải danh sách đánh giá', 'error');
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [page, ratingFilter, appliedSearch, showToast]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(search);
    if (page === 0 && search === appliedSearch) void fetchReviews();
  };

  const handleDeleteReview = async (id: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa',
      text: 'Bạn có chắc muốn xóa đánh giá này? Dữ liệu không thể khôi phục.',
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.delete(`/admin/reviews/${id}`);
      setReviews(prev => prev.filter(r => r.id !== id));
      showToast('Đã xóa đánh giá', 'success');
      setViewReview(null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Xóa đánh giá thất bại', 'error');
    }
  };

  return (
    <div>
      <div className="portal-title-row">
        <h2>Quản lý đánh giá (Reviews)</h2>
      </div>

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
              placeholder="Tìm kiếm nội dung, người đánh giá..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">Tìm</button>
        </form>

        <div className="form-group" style={{ flex: 1, minWidth: '180px', marginBottom: 0 }}>
          <select
            className="input-control"
            value={ratingFilter}
            onChange={(e) => { setRatingFilter(e.target.value); setPage(0); }}
          >
            <option value="">-- Tất cả số sao --</option>
            <option value="5">5 Sao</option>
            <option value="4">4 Sao</option>
            <option value="3">3 Sao</option>
            <option value="2">2 Sao</option>
            <option value="1">1 Sao</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : reviews.length === 0 ? (
        <div style={{ padding: '16px', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Không tìm thấy đánh giá nào.
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Người đánh giá</th>
                  <th>Phòng trọ</th>
                  <th>Đánh giá</th>
                  <th>Nội dung bình luận</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map(rev => (
                  <tr key={rev.id}>
                    <td data-mobile="title">
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{rev.tenant.fullName}</span>
                    </td>
                    <td data-label="Phòng trọ">
                      <Link to={`/rooms/${rev.room.id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {rev.room.roomName}
                      </Link>
                    </td>
                    <td data-label="Đánh giá">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f59e0b', fontWeight: 600 }}>
                        <Star size={16} fill="currentColor" /> {rev.rating}
                      </div>
                    </td>
                    <td data-mobile="wide" data-label="Bình luận" style={{ maxWidth: '300px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {rev.comment}
                      </div>
                    </td>
                    <td data-mobile="actions">
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button onClick={() => setViewReview(rev)} className="btn btn-outline btn-sm" title="Xem chi tiết">
                          <Eye size={14} />
                        </button>
                        <button onClick={() => handleDeleteReview(rev.id)} className="btn btn-outline btn-sm" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }} title="Xóa đánh giá">
                          <Trash2 size={14} />
                        </button>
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
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="btn btn-outline btn-sm">
                <ChevronLeft size={16} /> Trước
              </button>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                Trang {page + 1} / {totalPages}
              </span>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="btn btn-outline btn-sm">
                Sau <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* View Details Modal */}
      {viewReview && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Chi tiết Đánh giá #{viewReview.id}</h3>
              <button onClick={() => setViewReview(null)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Người đánh giá:</span>
                <div>
                  <div style={{ fontWeight: 600 }}>{viewReview.tenant.fullName}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{viewReview.tenant.email}</div>
                </div>
                
                <span style={{ color: 'var(--text-muted)' }}>Phòng trọ:</span>
                <Link to={`/rooms/${viewReview.room.id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>{viewReview.room.roomName}</Link>
                
                <span style={{ color: 'var(--text-muted)' }}>Ngày tạo:</span>
                <span style={{ fontWeight: 600 }}>{new Date(viewReview.createdAt).toLocaleString('vi-VN')}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Đánh giá:</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f59e0b', fontWeight: 600 }}>
                  <Star size={18} fill="currentColor" /> {viewReview.rating} / 5
                </div>
                
                <span style={{ color: 'var(--text-muted)' }}>Nội dung:</span>
                <div style={{ fontStyle: 'italic', color: 'var(--text-heading)', padding: '1rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px', lineHeight: 1.5 }}>
                  {viewReview.comment}
                </div>

                {viewReview.replyContent && (
                  <>
                    <span style={{ color: 'var(--text-muted)' }}>Chủ trọ phản hồi:</span>
                    <div style={{ padding: '1rem', backgroundColor: 'var(--primary-glow)', borderRadius: '8px', lineHeight: 1.5 }}>
                      <div style={{ fontWeight: 600, color: 'var(--primary)', marginBottom: '0.5rem' }}>
                        Phản hồi lúc {new Date(viewReview.repliedAt!).toLocaleString('vi-VN')}
                      </div>
                      {viewReview.replyContent}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => handleDeleteReview(viewReview.id)} className="btn btn-danger btn-sm">
                Xóa đánh giá này
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
