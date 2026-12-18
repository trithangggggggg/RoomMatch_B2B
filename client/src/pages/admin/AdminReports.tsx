import { FormDialog } from '../../components/modals/FormDialog';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, Check, X, Trash2, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { ModerationDeleteDialog } from './ModerationDeleteDialog';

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
  publicReply?: string;
  processedAt?: string;
  processedBy?: number;
  createdAt: string;
}

export const AdminReports: React.FC = () => {
  const { showToast } = useAuth();
  
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Search
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const filter = ['PENDING', 'RESOLVED', 'REJECTED'].includes(status) ? status : '';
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
  const [internalNote, setInternalNote] = useState('');
  const [impact, setImpact] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [lockLandlord, setLockLandlord] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal Xem chi tiết
  const [viewReport, setViewReport] = useState<Report | null>(initialReport && initialReport.status !== 'PENDING' ? initialReport : null);

  const fetchReports = React.useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      let query = `/admin/reports?page=${page}&size=10`;
      if (filter) query += '&status=' + filter;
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
  }, [page, filter, appliedSearch, showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(search);
    if (page === 0 && search === appliedSearch) void fetchReports();
  };

  const [deleting, setDeleting] = useState<number | null>(null);
  const handleDeleteReport = (id: number) => {
    setViewReport(null);
    setDeleting(id);
  };

  const handleOpenResolveModal = (id: number, status: 'RESOLVED' | 'REJECTED') => {
    setImpact(null);
    setProcessingNote('');
    setInternalNote('');
    setError('');
    setSelectedReportId(id);
    setResolveStatus(status);
    setLockLandlord(false);
    setResolveModalOpen(true);
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReportId || !processingNote.trim()) {
      setError('Nhập kết quả để gửi cho người báo cáo.');
      document.getElementById('resolve-note')?.focus();
      return;
    }

    setActionLoading(true);
    try {
      setError('');
      if (lockLandlord && impact === null) {
        const { data } = await api.get<number>('/admin/reports/' + selectedReportId + '/lock-impact');
        setImpact(data);
        return;
      }
      await api.put('/admin/reports/' + selectedReportId, {
        status: resolveStatus, note: processingNote.trim(), internalNote, lockLandlord, visibleRooms: impact,
      });
      showToast('Đã xử lý báo cáo vi phạm thành công', 'success');
      setResolveModalOpen(false);
      setProcessingNote('');
      setLockLandlord(false);
      fetchReports();
    } catch (err: any) {
      setImpact(null);
      setError(err.response?.data?.message || 'Chưa xử lý được báo cáo.');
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
      case 'RESOLVED': return 'Đã xác nhận vi phạm';
      case 'REJECTED': return 'Đã bác báo cáo';
      case 'PENDING': return 'Chờ xử lý';
      default: return 'Đã đóng';
    }
  };

  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div>
      {deleting !== null && <ModerationDeleteDialog id={deleting} resource="reports"
        onClose={() => setDeleting(null)} onDeleted={() => {
          showToast('Đã xóa báo cáo', 'success');
          if (reports.length === 1 && page > 0) setPage(page - 1);
          else void fetchReports();
        }}/>}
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
        <select className="input-control" style={{ width: 'auto' }} aria-label="Trạng thái báo cáo"
          value={filter} onChange={e => {
            setPage(0);
            setParams(e.target.value ? { status: e.target.value } : {});
          }}>
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">Chờ xử lý</option>
          <option value="RESOLVED">Đã xác nhận vi phạm</option>
          <option value="REJECTED">Đã bác báo cáo</option>
        </select>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.5rem', flex: 1, minWidth: 'min(100%, 280px)' }}>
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
                          <Check size={14} /> Xác nhận vi phạm
                        </button>
                        <button 
                          onClick={() => handleOpenResolveModal(rep.id, 'REJECTED')} 
                          className="btn btn-outline btn-sm"
                        >
                          <X size={14} /> Bác báo cáo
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
      {resolveModalOpen && <FormDialog size="wide"
        title={resolveStatus === 'RESOLVED' ? 'Xác nhận vi phạm' : 'Bác báo cáo'}
        context={'Báo cáo #' + selectedReportId}
        onClose={() => setResolveModalOpen(false)} onSubmit={handleResolveSubmit}
        error={error} busy={actionLoading} danger={lockLandlord && impact !== null}
        submitLabel={lockLandlord ? impact === null ? 'Kiểm tra trước khi khóa' : 'Xác nhận khóa tài khoản' : 'Gửi kết quả'}>
        <small>{(reports.find(r => r.id === selectedReportId) ?? initialReport)?.room.roomName}</small>
        <label htmlFor="resolve-note">Phản hồi cho người báo cáo</label>
        <textarea id="resolve-note" className="input-control" rows={3} maxLength={1000}
          placeholder="Nêu lý do và hướng xử lý…" value={processingNote} disabled={actionLoading}
          onChange={e => { setProcessingNote(e.target.value); setError(''); }} />
        <label htmlFor="internal-note">Ghi chú nội bộ <small>Chỉ admin</small></label>
        <textarea id="internal-note" className="input-control" rows={2} maxLength={1000}
          value={internalNote} disabled={actionLoading} onChange={e => setInternalNote(e.target.value)} />
        {resolveStatus === 'RESOLVED' && <>
          <small>Chủ trọ nhận cảnh báo riêng, không kèm thông tin người báo cáo.</small>
          <label className="report-lock"><input type="checkbox" checked={lockLandlord} disabled={actionLoading}
            onChange={e => { setLockLandlord(e.target.checked); setImpact(null); }} /> Khóa tài khoản chủ trọ</label>
          {impact !== null && <p role="alert" className="field-error">Chủ trọ sẽ mất quyền truy cập và {impact} tin đang hiển thị sẽ bị ẩn. Bỏ chọn để chỉ gửi cảnh báo.</p>}
        </>}
      </FormDialog>}

      {/* View Details Modal */}
      {viewReport && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3>Chi tiết Báo cáo #{viewReport.id}</h3>
              <button onClick={() => setViewReport(null)} aria-label="Đóng" className="modal-close-btn"><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(78px, 32%) minmax(0,1fr)', gap: '1rem', marginBottom: '1rem' }}>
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

                {viewReport.publicReply && <p>Đã trả lời người báo cáo: {viewReport.publicReply}</p>}
              {viewReport.processedAt && <small>Admin #{viewReport.processedBy} · {new Date(viewReport.processedAt).toLocaleString('vi-VN')}</small>}
              {viewReport.processingNote && (
                  <>
                    <span style={{ color: 'var(--text-muted)' }}>Ghi chú nội bộ:</span>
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

