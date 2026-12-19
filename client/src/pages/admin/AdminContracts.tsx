import { ContractDetailModal } from '../../components/contracts/ContractDetailModal';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Eye, ChevronLeft, ChevronRight, X, Search } from 'lucide-react';
import api from '../../apis/axiosClient';

interface Contract {
  id: number;
  notes?: string;
  roomNumber: string;
  roomName: string;
  roomAddress: string;
  tenantName: string;
  tenantPhone: string;
  landlordName: string;
  landlordPhone: string;
  depositAmount: number;
  monthlyRent: number;
  startDate: string;
  endDate: string;
  status: string;
  createdAt: string;
}

export const AdminContracts: React.FC = () => {
  const { showToast } = useAuth();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Filters
  const [statusFilter, setStatusFilter] = useState(''); // Default to showing all
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  // Modal Xem chi tiết
  const [document, setDocument] = useState<Contract | null>(null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  async function saveNotes() {
    if (!selectedContract || saving) return;
    setSaving(true);
    try {
      await api.patch('/v1/contracts/admin/' + selectedContract.id + '/notes', { notes });
      setContracts(items => items.map(item => item.id === selectedContract.id ? { ...item, notes } : item));
      setSelectedContract(null);
      showToast('Đã lưu ghi chú hợp đồng', 'success');
    } catch {
      showToast('Chưa lưu được ghi chú hợp đồng', 'error');
    } finally {
      setSaving(false);
    }
  }

  const statusMap: Record<string, string> = {
    PENDING_CONFIRM: 'Chờ ký',
    ACTIVE: 'Đang hiệu lực',
    EXPIRED: 'Đã hết hạn',
    TERMINATED: 'Đã hủy hợp đồng',
  };

  const getContractStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'badge-displaying';
      case 'EXPIRED':
        return 'badge-hidden';
      case 'TERMINATED':
        return 'badge-rented';
      default:
        return 'badge-hidden';
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get('/v1/contracts/admin', {
          params: { page: currentPage - 1, size: 10, status: statusFilter || undefined, search: searchQuery.trim() },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setContracts(res.data.content || []);
        setTotalPages(res.data.totalPages || 0);
      } catch {
        if (!controller.signal.aborted) {
          setContracts([]);
          setTotalPages(0);
          showToast('Không thể tải danh sách hợp đồng', 'error');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [currentPage, statusFilter, searchQuery, showToast]);

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Danh sách Hợp đồng</h2>
      </div>

      {/* Thanh lọc & tìm kiếm */}
      <div className="mobile-tabs-filter" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '12px', flexWrap: 'wrap' }}>
        {/* Tabs lọc trạng thái */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {[
            { id: '', label: 'Tất cả' },
            { id: 'PENDING_CONFIRM', label: 'Chờ ký' },
            { id: 'ACTIVE', label: 'Đang hoạt động' },
            { id: 'EXPIRED', label: 'Đã hết hạn' },
            { id: 'TERMINATED', label: 'Đã hủy' }
          ].map(tab => (
            <button
              key={tab.id}
              className={`btn ${statusFilter === tab.id ? 'btn-primary' : 'btn-outline'}`}
              style={{ borderRadius: '20px', padding: '0.5rem 1.25rem' }}
              onClick={() => { setCurrentPage(1); setStatusFilter(tab.id); }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Ô tìm kiếm */}
        <div style={{ position: 'relative', width: '300px' }}>
          <input
            type="text"
            placeholder="Mã hợp đồng, tên phòng hoặc hai bên"
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            value={searchQuery}
            onChange={(e) => { setCurrentPage(1); setSearchQuery(e.target.value); }}
          />
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : contracts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📄</div>
          <h3>Không tìm thấy hợp đồng nào</h3>
          <p>Không có hợp đồng nào tương thích với bộ lọc và từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th style={{ width: '180px' }}>Khách thuê</th>
                <th style={{ width: '180px' }}>Chủ trọ</th>
                <th>Phòng trọ</th>
                <th style={{ width: '120px' }}>Tiền đặt cọc</th>
                <th style={{ width: '140px' }}>Trạng thái</th>
                <th style={{ width: '220px' }}>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map(contract => (
                <tr key={contract.id}>
                  <td data-mobile="title">
                    <span style={{ fontWeight: 600 }}>{contract.tenantName}</span>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>SĐT: {contract.tenantPhone}</div>
                  </td>
                  <td data-label="Chủ trọ">
                    <span style={{ fontWeight: 600 }}>{contract.landlordName}</span>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>SĐT: {contract.landlordPhone}</div>
                  </td>
                  <td data-label="Phòng trọ">
                    <span style={{ fontWeight: 600 }}>Phòng {contract.roomNumber || '—'}</span>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-heading)', marginTop: '2px' }}>{contract.roomName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{contract.roomAddress}</div>
                  </td>
                  <td data-label="Tiền đặt cọc" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {contract.depositAmount?.toLocaleString('vi-VN')} đ
                  </td>
                  <td data-mobile="state">
                    <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {statusMap[contract.status] || contract.status}
                    </span>
                  </td>
                  <td data-mobile="actions">
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setDocument(contract)}><Eye size={14} /> Bản hợp đồng</button>
                        <button
                        className="btn btn-outline btn-sm"
                        onClick={() => { setNotes(contract.notes ?? ''); setSelectedContract(contract); }}
                        style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        Đối soát
                      </button>
                    </div>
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

      <ContractDetailModal open={!!document} contract={document} onClose={() => setDocument(null)} />
      {/* Modal Chi tiết Hợp đồng & Đối soát cọc */}
      {selectedContract && (
        <div className="modal-overlay" onClick={() => setSelectedContract(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>Thông tin đặt cọc hợp đồng #{selectedContract.id}</h3>
              <button onClick={() => setSelectedContract(null)} className="modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Khách thuê:</span>
                  <p style={{ margin: '2px 0 0 0', fontWeight: 600 }}>{selectedContract.tenantName}</p>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>SĐT: {selectedContract.tenantPhone}</p>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Chủ cho thuê (Chủ trọ):</span>
                  <p style={{ margin: '2px 0 0 0', fontWeight: 600 }}>{selectedContract.landlordName}</p>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>SĐT: {selectedContract.landlordPhone}</p>
                </div>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Phòng trọ thuê:</span>
                <p style={{ margin: '2px 0 0 0', fontWeight: 600 }}>Phòng {selectedContract.roomNumber || '—'} - {selectedContract.roomName}</p>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>{selectedContract.roomAddress}</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', padding: '1rem', backgroundColor: 'var(--bg-muted)', borderRadius: '12px' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Tiền đặt cọc:</span>
                  <p style={{ margin: '2px 0 0 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {selectedContract.depositAmount?.toLocaleString('vi-VN')} đ
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Tiền thuê hàng tháng:</span>
                  <p style={{ margin: '2px 0 0 0', fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-heading)' }}>
                    {selectedContract.monthlyRent?.toLocaleString('vi-VN')} đ
                  </p>
                </div>
                <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.25rem', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Thời hạn hợp đồng: </span>
                  <strong>{selectedContract.startDate}</strong> đến <strong>{selectedContract.endDate}</strong>
                </div>
              </div>

              <label>Ghi chú nội bộ của quản trị viên<textarea className="input-control" rows={3} value={notes} onChange={e => setNotes(e.target.value)} /></label>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button className="btn btn-primary" disabled={saving || notes === (selectedContract.notes ?? '')} onClick={saveNotes}>Lưu ghi chú</button>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSelectedContract(null)}>Đóng</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
