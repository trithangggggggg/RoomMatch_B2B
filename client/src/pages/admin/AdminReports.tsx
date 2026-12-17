import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, Check, X, Trash2, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Report {
  id: number;
  reporter: {
    fullName: string;
    email: string;
  };
  room: {
    id: number;
    roomName: string;
    address: string;
  };
  reason: string;
  status: string;
  processingNote?: string;
  createdAt: string;
}

export const AdminReports: React.FC = () => {
  const { showToast } = useAuth();
  
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Search
  const [params, setParams] = useSearchParams();
  const pendingOnly = params.get('status') === 'PENDING';
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const latestRequest = React.useRef(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal xử lý
  const initialReport = useLocation().state?.report as Report | undefined;
  const [resolveModalOpen, setResolveModalOpen] = useState(initialReport?.status === 'PENDING');
  const [selectedReportId, setSelectedReportId] = useState<number | null>(initialReport?.id ?? null);
  const [processingNote, setProcessingNote] = useState('');
  const [resolveStatus, setResolveStatus] = useState<'RESOLVED' | 'REJECTED'>('RESOLVED');
  const [lockLandlord, setLockLandlord] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal Xem chi tiết
  const [viewReport, setViewReport] = useState<Report | null>(initialReport && initialReport.status !== 'PENDING' ? initialReport : null);

  const fetchReports = React.useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      let query = `/admin/reports?page=${page}&size=10`;
      if (pendingOnly) query += '&status=PENDING';
      if (appliedSearch) query += `&search=${encodeURIComponent(appliedSearch)}`;
      const res = await api.get(query);
      if (request !== latestRequest.current) return;
      setReports(res.data.content || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error(err);
      showToast('Không thể tải danh sách báo cáo', 'error');
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [page, pendingOnly, appliedSearch, showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(search);
    if (page === 0 && search === appliedSearch) void fetchReports();
  };

  const handleDeleteReport = async (id: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa',
      text: 'Bạn có chắc muốn xóa vĩnh viễn báo cáo này khỏi cơ sở dữ liệu?',
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.delete(`/admin/reports/${id}`);
      setReports(prev => prev.filter(r => r.id !== id));
      showToast('Đã xóa báo cáo', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Xóa báo cáo thất bại', 'error');
    }
  };

  const handleOpenResolveModal = (id: number, status: 'RESOLVED' | 'REJECTED') => {
    setSelectedReportId(id);
    setResolveStatus(status);
    setLockLandlord(false);
    setResolveModalOpen(true);
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReportId || !processingNote.trim()) {
      showToast('Vui lòng nhập ghi chú xử lý', 'warning');
      return;
    }

    setActionLoading(true);
    try {
      await api.put(`/admin/reports/${selectedReportId}?status=${resolveStatus}&note=${encodeURIComponent(processingNote)}&lockLandlord=${lockLandlord}`);
      showToast('Đã xử lý báo cáo vi phạm thành công', 'success');
      setResolveModalOpen(false);
      setProcessingNote('');
      setLockLandlord(false);
      fetchReports();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Xử lý thất bại', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'RESOLVED': return 'badge-displaying';
      case 'REJECTED': return 'badge-rented';
      case 'PENDING': return 'badge-draft';
      default: return 'badge-hidden';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'RESOLVED': return 'Đã xử lý';
      case 'REJECTED': return 'Đã từ chối';
      case 'PENDING': return 'Chờ xử lý';
      default: return 'Đã đóng';
    }
  };

  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div>
      <div className="portal-title-row">
        <h2>Giải quyết báo cáo vi phạm</h2>
      </div>

      <div className="mobile-filters" style={{
        display: 'flex',
        gap: '1rem',
        marginBottom: '12px',
        backgroundColor: 'var(--bg-card)',
        padding: '1.25rem',
        borderRadius: '12px',
        border: '1px solid var(--border-color)'
      }}>
        <label><input type="checkbox" checked={pendingOnly} onChange={e => {
          setPage(0);
          setParams(e.target.checked ? { status: 'PENDING' } : {});
        }} /> Chỉ báo cáo chờ xử lý</label>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: 1, minWidth: '280px' }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input-control"
              style={{ paddingLeft: '2.5rem' }}
              placeholder="Tìm kiếm báo cáo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">Tìm</button>
        </form>
      </div>

      {reports.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Hiện tại không có báo cáo vi phạm nào.
        </div>
      ) : (
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Người báo cáo</th>
                <th>Phòng bị báo cáo</th>
                <th>Lý do vi phạm</th>
                <th>Trạng thái</th>
                <th>Giải quyết báo cáo</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(rep => (
                <tr key={rep.id}>
                  <td data-mobile="title">
                    <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{rep.reporter.fullName}</span>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{rep.reporter.email}</div>
                  </td>
                  <td data-mobile="wide" data-label="Phòng bị báo cáo">
                    <Link to={`/rooms/${rep.room.id}`} style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                      {rep.room.roomName}
                    </Link>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{rep.room.address}</div>
                  </td>
                  <td data-mobile="wide" data-label="Lý do vi phạm" style={{ maxWidth: '280px', fontSize: '0.85rem' }}>{rep.reason}</td>
                  <td data-mobile="state">
                    <span className={`card-badge ${getStatusBadgeClass(rep.status)}`} style={{ position: 'relative' }}>
                      {getStatusLabel(rep.status)}
                    </span>
                  </td>
                  <td data-mobile="actions">
                    {rep.status === 'PENDING' ? (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button 
                          onClick={() => handleOpenResolveModal(rep.id, 'RESOLVED')} 
                          className="btn btn-primary btn-sm"
                          style={{ backgroundColor: 'var(--success)' }}
                        >
                          <Check size={14} /> Duyệt phạt
                        </button>
                        <button 
                          onClick={() => handleOpenResolveModal(rep.id, 'REJECTED')} 
                          className="btn btn-danger btn-sm"
                        >
                          <X size={14} /> Bỏ qua
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {rep.processingNote && <span>Ghi chú: {rep.processingNote}</span>}
                      </div>
                    )}
                  </td>
                  <td data-mobile="actions">
                    <div style={{ display: 'flex', gap: '0.25rem' }}>
                      <button onClick={() => setViewReport(rep)} className="btn btn-outline btn-sm" title="Xem chi tiết">
                        <Eye size={14} />
                      </button>
                      <button onClick={() => handleDeleteReport(rep.id)} className="btn btn-outline btn-sm" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }} title="Xóa báo cáo">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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

      {/* Resolve Modal */}
      {resolveModalOpen && (
        <div className="modal-overlay" onClick={() => setResolveModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>
                {resolveStatus === 'RESOLVED' ? 'Xác nhận xử phạt vi phạm' : 'Bác bỏ báo cáo vi phạm'}
              </h3>
              <button type="button" className="close-btn" aria-label="Đóng" onClick={() => setResolveModalOpen(false)}><X size={16} /></button>
            </div>
            
            <form onSubmit={handleResolveSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label htmlFor="resolve-note">Ghi chú xử lý (Gửi đến báo cáo viên & chủ trọ) *</label>
                  <textarea
                    id="resolve-note"
                    rows={4}
                    className="input-control"
                    placeholder="Nhập ghi chú phản hồi chi tiết về hành động của Admin..."
                    value={processingNote}
                    onChange={(e) => setProcessingNote(e.target.value)}
                    disabled={actionLoading}
                    required
                  />
                </div>
                {resolveStatus === 'RESOLVED' && (
                  <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', padding: '1rem', backgroundColor: 'var(--bg-muted)', borderRadius: '8px' }}>
                    <input 
                      type="checkbox" 
                      id="lock-landlord" 
                      checked={lockLandlord}
                      onChange={(e) => setLockLandlord(e.target.checked)}
                      disabled={actionLoading}
                      style={{ width: '1.25rem', height: '1.25rem', cursor: 'pointer' }}
                    />
                    <label htmlFor="lock-landlord" style={{ margin: 0, cursor: 'pointer', color: 'var(--danger)', fontWeight: 600 }}>
                      Khóa tài khoản chủ trọ này ngay lập tức & Ẩn toàn bộ phòng trọ
                    </label>
                  </div>
                )}
              </div>
              
              <div className="modal-footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setResolveModalOpen(false)} disabled={actionLoading}>
                  Hủy bỏ
                </button>
                <button type="submit" className={`btn ${resolveStatus === 'RESOLVED' ? 'btn-primary' : 'btn-danger'} btn-sm`} disabled={actionLoading}>
                  {actionLoading ? 'Đang gửi...' : 'Xác nhận'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {viewReport && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3>Chi tiết Báo cáo #{viewReport.id}</h3>
              <button onClick={() => setViewReport(null)} className="modal-close-btn"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Người báo cáo:</span>
                <span style={{ fontWeight: 600 }}>{viewReport.reporter.fullName}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                <span style={{ fontWeight: 600 }}>{viewReport.reporter.email}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Phòng vi phạm:</span>
                <Link to={`/rooms/${viewReport.room.id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>{viewReport.room.roomName}</Link>
                
                <span style={{ color: 'var(--text-muted)' }}>Ngày tạo:</span>
                <span style={{ fontWeight: 600 }}>{new Date(viewReport.createdAt).toLocaleString('vi-VN')}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Trạng thái:</span>
                <span style={{ fontWeight: 600 }}>{getStatusLabel(viewReport.status)}</span>
                
                <span style={{ color: 'var(--text-muted)' }}>Lý do vi phạm:</span>
                <span style={{ fontStyle: 'italic', color: 'var(--text-heading)', padding: '0.5rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px' }}>
                  "{viewReport.reason}"
                </span>

                {viewReport.processingNote && (
                  <>
                    <span style={{ color: 'var(--text-muted)' }}>Ghi chú xử lý:</span>
                    <span style={{ fontWeight: 600 }}>{viewReport.processingNote}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

