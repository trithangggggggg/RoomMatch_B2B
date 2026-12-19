import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TablePager, useTablePage } from '../../components/common/TableControls';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { useChat } from '../../store/ChatContext';
import { useRentalContacts } from '../../hooks/useRentalContacts';
import { TenantNickname } from '../../components/RentalContacts';
import { Search, Users, FileText, MessageCircle, Eye, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { StatusBadge } from '../../components/common/StatusBadge';
import { maskedIdentityCard } from '../../utils/identityCard';

interface RoommateRecord {
  id?: number;
  fullName: string;
  dob?: string;
  cmnd?: string;
  phoneNumber?: string;
}

interface TenantRecord {
  tenantId: number;
  fullName: string;
  phoneNumber: string;
  email: string;
  avatar?: string;
  contractId: number;
  contractCode?: string;
  roomId: number;
  roomName: string;
  roomNumber?: string;
  monthlyRent: number;
  depositAmount: number;
  startDate: string;
  endDate: string;
  contractStatus: string;
  headcount?: number;
  roommates?: RoommateRecord[];
}

export const LandlordTenants: React.FC = () => {
  const { showToast } = useAuth();
  const { startConversationWith } = useChat();
  const { names } = useRentalContacts();
  const nickname = (item: TenantRecord) => item.contractStatus === 'ACTIVE' &&
    <TenantNickname tenantId={item.tenantId} name={item.fullName} nickname={names.get(item.tenantId)} />;
  const navigate = useNavigate();

  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'TERMINATED' | 'EXPIRING'>('ALL');
  
  // Modal state
  const [selectedTenant, setSelectedTenant] = useState<TenantRecord | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const fetchTenantsData = React.useCallback(async () => {
    setLoading(true);
    try {
      // Fetch all contracts for this landlord
      const res = await api.get('/v1/contracts/landlord?size=1000');
      const contractList = res.data.content || res.data || [];

      const records: TenantRecord[] = await Promise.all(
        contractList.map(async (item: any) => {
          let roommatesList = item.roommates || [];
          if (!roommatesList || roommatesList.length === 0) {
            try {
              const rmRes = await api.get(`/v1/roommates/contract/${item.id}`);
              roommatesList = rmRes.data || [];
            } catch {
              roommatesList = [];
            }
          }

          return {
            tenantId: item.tenantId || item.tenant?.id,
            fullName: item.tenantName || item.tenant?.fullName || 'Khách thuê',
            phoneNumber: item.tenantPhone || item.tenant?.phoneNumber || 'Chưa có SĐT',
            email: item.tenantEmail || item.tenant?.email || 'Chưa có Email',
            avatar: item.tenant?.avatar,
            contractId: item.id,
            contractCode: item.contractCode || `HD-${item.id}`,
            roomId: item.roomId || item.room?.id,
            roomName: item.roomName || item.room?.roomName || 'Phòng trọ',
            roomNumber: item.room?.roomNumber,
            monthlyRent: item.monthlyRent || item.room?.price || 0,
            depositAmount: item.depositAmount || 0,
            startDate: item.startDate,
            endDate: item.endDate,
            contractStatus: item.status || 'ACTIVE',
            headcount: item.headcount || (1 + roommatesList.length),
            roommates: roommatesList.map((rm: RoommateRecord) => ({ ...rm, cmnd: maskedIdentityCard(rm.cmnd) }))
          };
        })
      );

      setTenants(records);
    } catch (err: any) {
      showToast('Không thể tải danh sách khách thuê: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchTenantsData();
  }, [fetchTenantsData]);

  const removeDiacritics = (str: string) =>
    str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

  const filteredTenants = tenants.filter(t => {
    const q = removeDiacritics(searchQuery.toLowerCase().trim());
    const matchesRoommate = t.roommates?.some(rm =>
      removeDiacritics(rm.fullName.toLowerCase()).includes(q) ||
      (rm.phoneNumber && rm.phoneNumber.includes(q)) ||
      (rm.cmnd && rm.cmnd.includes(q))
    );

    const matchesSearch = 
      removeDiacritics(t.fullName.toLowerCase()).includes(q) ||
      removeDiacritics((names.get(t.tenantId) ?? '').toLowerCase()).includes(q) ||
      t.phoneNumber.includes(q) ||
      removeDiacritics(t.email.toLowerCase()).includes(q) ||
      removeDiacritics(t.roomName.toLowerCase()).includes(q) ||
      Boolean(matchesRoommate);

    if (!matchesSearch) return false;

    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ACTIVE') return t.contractStatus === 'ACTIVE';
    if (statusFilter === 'TERMINATED') return t.contractStatus === 'TERMINATED' || t.contractStatus === 'EXPIRED';
    if (statusFilter === 'EXPIRING') {
      if (t.contractStatus !== 'ACTIVE') return false;
      const daysLeft = Math.ceil((new Date(t.endDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
      return daysLeft <= 30 && daysLeft >= 0;
    }
    return true;
  });

  const activeContracts = tenants.filter(t => t.contractStatus === 'ACTIVE');
  const activeContractsCount = activeContracts.length;
  const activePeopleCount = activeContracts.reduce((acc, t) => acc + (t.headcount || (1 + (t.roommates?.length || 0))), 0);
  const activeRoommatesCount = activePeopleCount - activeContractsCount;
  const totalDeposit = tenants.reduce((acc, curr) => acc + (curr.contractStatus === 'ACTIVE' ? curr.depositAmount : 0), 0);
  const expiringCount = tenants.filter(t => {
    if (t.contractStatus !== 'ACTIVE') return false;
    const daysLeft = Math.ceil((new Date(t.endDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
    return daysLeft <= 30 && daysLeft >= 0;
  }).length;

  const handleChat = async (tenantId: number, roomId: number) => {
    if (!tenantId) {
      showToast('Không tìm thấy ID khách thuê', 'error');
      return;
    }
    await startConversationWith(tenantId, roomId);
  };

  const getStatusBadge = (status: string, endDate: string) => {
    const daysLeft = Math.ceil((new Date(endDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
    if (status === 'ACTIVE' && daysLeft <= 30 && daysLeft >= 0) {
      return <StatusBadge status={status} customLabel={`Sắp hết hạn (${daysLeft} ngày)`} />;
    }
    return <StatusBadge status={status} type="contract" />;
  };

  const pagination = useTablePage(filteredTenants, 8);

  return (
    <div className="portal-page">
      <div className="portal-page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <h1 className="portal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Users size={24} style={{ color: 'var(--primary)' }} /> Quản lý khách thuê
          </h1>
          <p className="portal-subtitle">Danh sách khách hàng đang thuê và lịch sử thuê phòng trọ của bạn</p>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="m-tenants-kpi" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.25rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Khách đang thuê</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)' }}>{activePeopleCount} người</div>
          {activeRoommatesCount > 0 && (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              ({activeContractsCount} người ký HĐ, {activeRoommatesCount} ở cùng)
            </div>
          )}
        </div>
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.25rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Hợp đồng sắp hết hạn</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--warning)' }}>{expiringCount} người</div>
        </div>
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1.25rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>Tổng tiền cọc đang giữ</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--success)' }}>{totalDeposit.toLocaleString('vi-VN')} đ</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', minWidth: '280px', flex: 1 }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="input-control"
            style={{ paddingLeft: '2.4rem' }}
            placeholder="Tìm theo tên khách, SĐT, Email, tên phòng..."
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); pagination.setPage(1); }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button 
            className={`btn btn-sm ${statusFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setStatusFilter('ALL'); pagination.setPage(1); }}
          >
            Tất cả ({tenants.length})
          </button>
          <button 
            className={`btn btn-sm ${statusFilter === 'ACTIVE' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setStatusFilter('ACTIVE'); pagination.setPage(1); }}
          >
            Đang thuê ({activeContractsCount})
          </button>
          <button 
            className={`btn btn-sm ${statusFilter === 'EXPIRING' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setStatusFilter('EXPIRING'); pagination.setPage(1); }}
          >
            Sắp hết hạn ({expiringCount})
          </button>
          <button 
            className={`btn btn-sm ${statusFilter === 'TERMINATED' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => { setStatusFilter('TERMINATED'); pagination.setPage(1); }}
          >
            Đã thanh lý
          </button>
        </div>
      </div>

      {/* Tenants Table */}
      <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
        {loading ? (
          <TableSkeleton />
        ) : filteredTenants.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Users size={40} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
            <p>Chưa có khách thuê nào phù hợp</p>
          </div>
        ) : (
          <>
          <div className="table-responsive desktop-only-table">
            <table className="portal-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th>KHÁCH THUÊ</th>
                  <th>PHÒNG ĐANG THUÊ</th>
                  <th>THỜI HẠN HỢP ĐỒNG</th>
                  <th>TIỀN CỌC</th>
                  <th>TRẠNG THÁI</th>
                  <th style={{ textAlign: 'right' }}>THAO TÁC</th>
                </tr>
              </thead>
              <tbody>
                {pagination.rows.map(item => (
                  <tr key={item.contractId}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {item.avatar ? (
                          <img src={item.avatar} alt={item.fullName} style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '38px', height: '38px', borderRadius: '50%', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                            {item.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{item.fullName}</div>
                          {nickname(item)}
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>📞 {item.phoneNumber}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>✉️ {item.email}</div>
                          {item.roommates && item.roommates.length > 0 && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: '0.25rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Users size={12} /> +{item.roommates.length} nhân khẩu ở cùng
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <Link to={`/rooms/${item.roomId}`} style={{ fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
                        {item.roomName}
                      </Link>
                      {item.roomNumber && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Số phòng: {item.roomNumber}</div>}
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.2rem' }}>
                        {item.monthlyRent ? item.monthlyRent.toLocaleString('vi-VN') + ' đ/tháng' : ''}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>
                      <div>📅 <strong>Từ:</strong> {new Date(item.startDate).toLocaleDateString('vi-VN')}</div>
                      <div>📅 <strong>Đến:</strong> {new Date(item.endDate).toLocaleDateString('vi-VN')}</div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--success)', fontSize: '0.9rem' }}>
                      {item.depositAmount ? item.depositAmount.toLocaleString('vi-VN') + ' đ' : '0 đ'}
                    </td>
                    <td>
                      {getStatusBadge(item.contractStatus, item.endDate)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: 'var(--primary)', borderColor: 'var(--primary)' }}
                          onClick={() => handleChat(item.tenantId, item.roomId)}
                          title="Nhắn tin với khách"
                        >
                          <MessageCircle size={14} /> Nhắn tin
                        </button>
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                          onClick={() => {
                            setSelectedTenant(item);
                            setDetailModalOpen(true);
                          }}
                          title="Xem chi tiết"
                        >
                          <Eye size={14} /> Chi tiết
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stitch Tenant Cards (<= 768px only) */}
          <div className="mobile-only-cards" style={{ padding: '12px' }} aria-label="Danh sách khách thuê di động">
            {pagination.rows.map(item => (
              <article key={item.contractId} className="m-card">
                <div className="m-card-head-between">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    {item.avatar ? (
                      <img src={item.avatar} alt={item.fullName} className="m-card-avatar" />
                    ) : (
                      <div className="m-card-avatar">{item.fullName.charAt(0).toUpperCase()}</div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="m-card-title">{item.fullName}</div>
                      {nickname(item)}
                      <div className="m-card-sub">{item.phoneNumber || '—'}</div>
                      <div className="m-card-sub">{item.email}</div>
                    </div>
                  </div>
                  <div style={{ flexShrink: 0 }}>{getStatusBadge(item.contractStatus, item.endDate)}</div>
                </div>

                {item.roommates && item.roommates.length > 0 && (
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--primary)' }}>
                    👥 +{item.roommates.length} nhân khẩu ở cùng
                  </div>
                )}

                <div className="m-card-divider">
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--primary)' }}>{item.roomName}</div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-heading)' }}>
                    {item.monthlyRent.toLocaleString('vi-VN')} đ/tháng
                  </div>

                  <div className="m-mint-grid" style={{ marginTop: '4px' }}>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Thời hạn hợp đồng</div>
                      <div className="m-card-sub" style={{ color: 'var(--text-heading)', marginTop: '2px' }}>Từ: {new Date(item.startDate).toLocaleDateString('vi-VN')}</div>
                      <div className="m-card-sub" style={{ color: 'var(--text-heading)' }}>Đến: {new Date(item.endDate).toLocaleDateString('vi-VN')}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Tiền cọc</div>
                      <div className="m-card-price" style={{ marginTop: '4px' }}>{item.depositAmount.toLocaleString('vi-VN')} đ</div>
                    </div>
                  </div>
                </div>

                <div className="m-card-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: 'var(--primary)', borderColor: 'var(--primary)' }}
                    onClick={() => handleChat(item.tenantId, item.roomId)}
                  >
                    <MessageCircle size={14} /> Nhắn tin
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => { setSelectedTenant(item); setDetailModalOpen(true); }}
                  >
                    <Eye size={14} /> Chi tiết
                  </button>
                </div>
              </article>
            ))}
          </div>
          <TablePager page={pagination.page} pages={pagination.pages} onChange={pagination.setPage} />
          </>
        )}
      </div>

      {/* Tenant Detail Modal */}
      {detailModalOpen && selectedTenant && (
        <div className="modal-overlay" onClick={() => setDetailModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={20} style={{ color: 'var(--primary)' }} /> Chi tiết hồ sơ Khách thuê
              </h3>
              <button type="button" className="close-btn" aria-label="Đóng" onClick={() => setDetailModalOpen(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
                {/* Left Column: Tenant & Room Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Tenant Header Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', backgroundColor: 'var(--bg-body)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                    {selectedTenant.avatar ? (
                      <img src={selectedTenant.avatar} alt={selectedTenant.fullName} style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem' }}>
                        {selectedTenant.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-heading)' }}>{selectedTenant.fullName}</h4>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginTop: '0.25rem' }}>📞 SĐT: <strong>{selectedTenant.phoneNumber}</strong></div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>✉️ Email: <strong>{selectedTenant.email}</strong></div>
                    </div>
                  </div>

                  {/* Rented Room Info */}
                  <div>
                    <strong>Thông tin phòng đang thuê:</strong>
                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--bg-body)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--primary)', marginBottom: '0.35rem' }}>
                        {selectedTenant.roomName}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.85rem' }}>
                        <div>💵 <strong>Giá thuê:</strong> {selectedTenant.monthlyRent.toLocaleString('vi-VN')} đ/tháng</div>
                        <div>💰 <strong>Tiền cọc:</strong> {selectedTenant.depositAmount.toLocaleString('vi-VN')} đ</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Contract Info & Actions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Contract Info */}
                  <div>
                    <strong>Thông tin hợp đồng:</strong>
                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--bg-body)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>Mã hợp đồng: <strong>{selectedTenant.contractCode}</strong></div>
                      <div style={{ fontSize: '0.85rem', marginBottom: '0.35rem' }}>📅 Ngày bắt đầu: <strong>{new Date(selectedTenant.startDate).toLocaleDateString('vi-VN')}</strong></div>
                      <div style={{ fontSize: '0.85rem' }}>📅 Ngày hết hạn: <strong>{new Date(selectedTenant.endDate).toLocaleDateString('vi-VN')}</strong></div>
                      <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.85rem' }}>Trạng thái:</span>
                        {getStatusBadge(selectedTenant.contractStatus, selectedTenant.endDate)}
                      </div>
                    </div>
                  </div>

                  {/* Roommates / Occupants Info */}
                  {selectedTenant.roommates && selectedTenant.roommates.length > 0 && (
                    <div>
                      <strong>Nhân khẩu ở cùng ({selectedTenant.roommates.length}):</strong>
                      <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '140px', overflowY: 'auto' }}>
                        {selectedTenant.roommates.map((rm, idx) => (
                          <div key={rm.id || idx} style={{ padding: '0.5rem 0.75rem', backgroundColor: 'var(--bg-body)', borderRadius: '6px', border: '1px solid var(--border-light)', fontSize: '0.82rem' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>👤 {rm.fullName}</div>
                            <div style={{ color: 'var(--text-muted)', marginTop: '2px', display: 'flex', gap: '0.75rem' }}>
                              <span>🪪 {rm.cmnd || 'Chưa cập nhật'}</span>
                              <span>📞 {rm.phoneNumber || 'Không có SĐT'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Actions inside Modal */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: 'auto' }}>
                    <button
                      className="btn btn-primary"
                      style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                      onClick={() => {
                        setDetailModalOpen(false);
                        handleChat(selectedTenant.tenantId, selectedTenant.roomId);
                      }}
                    >
                      <MessageCircle size={16} /> Nhắn tin trực tiếp với khách
                    </button>
                    <button
                      className="btn btn-outline"
                      style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                      onClick={() => {
                        setDetailModalOpen(false);
                        navigate('/landlord/contracts');
                      }}
                    >
                      <FileText size={16} /> Quản lý hợp đồng của phòng này
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setDetailModalOpen(false)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
