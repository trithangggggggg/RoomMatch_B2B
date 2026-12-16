import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Plus, Printer, X, Eye, Search, Users, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { printElement } from '../../utils/printElement';
import { maskedIdentityCard } from '../../utils/identityCard';
import { useReputation } from '../../components/Reputation';
import { contractDeviceHeaders } from '../../utils/contractDevice';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import './../../index.css';
import { ContractDetailModal } from '../../components/contracts/ContractDetailModal';
import { RoommateManagerModal } from '../../components/contracts/RoommateManagerModal';
import { useNavigate } from 'react-router-dom';


const emptyTenant = { tenantName: '', tenantDob: '', tenantHktt: '', tenantCardPreview: '', tenantPhone: '' };

export const LandlordContracts: React.FC = () => {
  const { showToast, user } = useAuth();
  const { data: reputation } = useReputation();
  const [commercial, setCommercial] = useState<boolean>();
  const navigate = useNavigate();
  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const statusMap: Record<string, string> = {
    PENDING_CONFIRM: 'Chờ khách ký',
    ACTIVE: 'Đang hiệu lực',
    EXPIRED: 'Đã hết hạn',
    TERMINATED: 'Đã hủy hợp đồng',
  };

  const getContractStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING_CONFIRM':
        return 'badge-pending';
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

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rooms, setRooms] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    roomId: '',
    tenantEmail: '',
    // Landlord
    landlordName: '',
    landlordDob: '',
    landlordHktt: '',
    landlordCmnd: '',
    landlordCmndDate: '',
    landlordCmndPlace: '',
    landlordPhone: '',
    // Tenant
    ...emptyTenant,
    // Contract
    floorNumber: '',
    roomNumber: '',
    roomAddress: '',
    monthlyRent: '',
    paymentMethod: 'Chuyển khoản ngân hàng (VietQR)',
    electricityPrice: '3500',
    waterPrice: '100000',
    depositAmount: '',
    startDate: '',
    endDate: '',
    notes: ''
  });

  const printRef = useRef<HTMLDivElement>(null);

  const [selectedContract, setSelectedContract] = useState<any>(null);
  const [showDetailPreview, setShowDetailPreview] = useState(false);
  const [roommateContractId, setRoommateContractId] = useState<number | null>(null);

  const { data, isPending: loading } = usePortalQuery<PortalPage<any>>('contracts', `/v1/contracts/landlord?size=1000`);
  const contracts = data?.content ?? [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredContracts = contracts.filter(c => !tableFilter || (c.status) === tableFilter).filter(c => 
    c.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.tenantName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.tenantPhone?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredContracts.length / ITEMS_PER_PAGE);
  const displayedContracts = filteredContracts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const toDateInput = (value?: string | null) => {
    if (!value) return '';
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const match = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (match) {
      return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    }
    return '';
  };

  const handleOpenForm = async () => {
    if (user?.ekycStatus !== 'VERIFIED') {
      Swal.fire({
        title: 'Yêu cầu xác minh danh tính (eKYC)',
        text: 'Tài khoản của bạn (Chủ trọ) chưa được xác minh eKYC. Vui lòng xác minh eKYC trước khi tạo hợp đồng!',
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

    setCommercial(undefined);
    setShowForm(true);
    // Điền ngay thông tin Bên A từ session hiện tại trước khi tải bản mới nhất từ /users/profile
    setFormData(prev => ({
      ...prev,
      ...emptyTenant,
      tenantEmail: '',
      landlordName: user?.fullName || prev.landlordName,
      landlordPhone: user?.phoneNumber || prev.landlordPhone,
      landlordDob: user?.dob || prev.landlordDob,
      landlordHktt: user?.hktt || prev.landlordHktt,
      landlordCmnd: user?.idCardNumber || prev.landlordCmnd,
      landlordCmndDate: user?.idCardDate || prev.landlordCmndDate,
      landlordCmndPlace: user?.idCardPlace || prev.landlordCmndPlace,
    }));

    const [profileRes, roomsRes, feesRes] = await Promise.allSettled([
      api.get('/users/profile'),
      api.get('/rooms/my-listings?size=100'),
      api.get<{ commercialFeesEnabled: boolean }>('/v1/contracts/landlord/fees'),
    ]);
    if (feesRes.status === 'fulfilled') setCommercial(feesRes.value.data.commercialFeesEnabled);
    else showToast('Không thể tải biểu phí. Vui lòng mở lại mẫu hợp đồng.', 'error');

    const profile = profileRes.status === 'fulfilled' ? profileRes.value.data : null;
    let roomData: any[] = [];
    if (roomsRes.status === 'fulfilled') {
      const raw = roomsRes.value.data;
      roomData = Array.isArray(raw) ? raw : (raw.content || []);
      roomData = roomData.filter((r: any) => r.status === 'DISPLAYING' || r.status === 'TEMPORARILY_HIDDEN');
      setRooms(roomData);
    } else {
      showToast('Không thể tải danh sách phòng', 'error');
    }

    const firstRoom = roomData[0];
    setFormData(prev => ({
      ...prev,
      landlordName: profile?.fullName || user?.fullName || prev.landlordName,
      landlordPhone: profile?.phoneNumber || user?.phoneNumber || prev.landlordPhone,
      landlordDob: toDateInput(profile?.dob || user?.dob) || prev.landlordDob,
      landlordHktt: profile?.hktt || user?.hktt || prev.landlordHktt,
      landlordCmnd: profile?.idCardNumber || user?.idCardNumber || prev.landlordCmnd,
      landlordCmndDate: toDateInput(profile?.idCardDate || user?.idCardDate) || prev.landlordCmndDate,
      landlordCmndPlace: profile?.idCardPlace || user?.idCardPlace || prev.landlordCmndPlace,
      ...(firstRoom ? {
        roomId: String(firstRoom.id),
        roomAddress: firstRoom.address || '',
        monthlyRent: firstRoom.price ?? '',
        depositAmount: firstRoom.depositAmount ?? firstRoom.price ?? '',
        electricityPrice: firstRoom.electricityPrice ?? prev.electricityPrice,
        waterPrice: firstRoom.waterPrice ?? prev.waterPrice,
        floorNumber: firstRoom.floorNumber ?? '',
        roomNumber: firstRoom.roomNumber ?? '',
      } : {}),
    }));
  };

  const handlePrint = () => {
    printElement(printRef.current, 'Hợp đồng thuê phòng Trozi');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.ekycStatus !== 'VERIFIED') {
      showToast('Tài khoản của bạn chưa được xác minh eKYC', 'error');
      return;
    }
    if (commercial === undefined) return;
    setSubmitting(true);
    try {
      await api.post('/v1/contracts/landlord', {
        commercialFeesEnabled: commercial,
        roomId: Number(formData.roomId),
        tenantEmailOrPhone: formData.tenantEmail.trim(),
        startDate: formData.startDate,
        endDate: formData.endDate,
        depositAmount: Number(formData.depositAmount),
        monthlyRent: Number(formData.monthlyRent),
        landlordDob: formData.landlordDob,
        landlordHktt: formData.landlordHktt,
        landlordCmnd: formData.landlordCmnd,
        landlordCmndDate: formData.landlordCmndDate,
        landlordCmndPlace: formData.landlordCmndPlace,
        tenantDob: formData.tenantDob,
        tenantHktt: formData.tenantHktt,
        floorNumber: formData.floorNumber,
        roomNumber: formData.roomNumber,
        paymentMethod: formData.paymentMethod,
        electricityPrice: Number(formData.electricityPrice),
        waterPrice: Number(formData.waterPrice),
        notes: formData.notes
      }, { headers: commercial ? contractDeviceHeaders() : {} });
      showToast('Lưu hợp đồng thành công', 'success');
      setShowForm(false);
      setShowPreview(false); 
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi lưu hợp đồng', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, ...(name === 'tenantEmail' ? emptyTenant : {}), [name]: value }));
  };

  const [searchingTenant, setSearchingTenant] = useState(false);

  const handleSearchTenant = async () => {
    if (!formData.tenantEmail.trim()) {
      showToast('Vui lòng nhập Email hoặc SĐT của khách thuê', 'error');
      return;
    }
    setSearchingTenant(true);
    try {
      const res = await api.get('/users/search-tenant', { params: { identifier: formData.tenantEmail.trim() } });
      const tenantData = res.data;
      setFormData(prev => prev.tenantEmail !== formData.tenantEmail ? prev : ({
        ...prev,
        tenantName: tenantData.fullName || '',
        tenantDob: tenantData.dob || '',
        tenantHktt: tenantData.hktt || '',
        tenantCardPreview: maskedIdentityCard(tenantData.cmnd),
        tenantPhone: tenantData.phoneNumber || '',
        tenantEmail: tenantData.email || prev.tenantEmail
      }));
      if (!tenantData.cmnd) {
        showToast('Khách thuê cần cập nhật số CMND/CCCD trong hồ sơ trước khi lập hợp đồng.', 'warning');
      } else {
        showToast('Đã tìm thấy khách thuê đã xác minh eKYC.', 'success');
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || 'Không tìm thấy khách thuê. Khách thuê cần đăng ký tài khoản và eKYC trước.';
      Swal.fire({
        title: 'Không thể lập hợp đồng cho khách thuê này',
        text: errorMsg,
        icon: 'error',
        confirmButtonText: 'Đã hiểu',
        customClass: { popup: 'swal-popup' }
      });
    } finally {
      setSearchingTenant(false);
    }
  };

  const handleProposeDepositSettlement = async (contract: any) => {
    const held = contract.heldDepositAmount || contract.depositAmount || 0;
    const { value, isConfirmed } = await Swal.fire({
      title: `Thanh lý & trả cọc HĐ #${contract.id}`,
      html: `
        <div style="text-align:left;font-size:0.88rem;line-height:1.5">
          <p style="margin:0 0 10px">Tiền cọc Sàn đang giữ hộ: <strong style="color:#087c28">${held.toLocaleString('vi-VN')} đ</strong></p>
          <label style="display:block;font-weight:600;margin-bottom:4px">Số tiền khấu trừ hư hỏng / điện nước cuối (đ):</label>
          <input id="swal-deduction" type="number" min="0" max="${held}" value="0" class="swal2-input" style="margin:0 0 10px;width:100%;box-sizing:border-box" />
          <label style="display:block;font-weight:600;margin-bottom:4px">Ghi chú / Lý do khấu trừ (để trống nếu trả 100% cọc):</label>
          <textarea id="swal-reason" rows="3" class="swal2-textarea" placeholder="VD: Phòng nguyên vẹn, hoàn 100% cọc cho khách..." style="margin:0;width:100%;box-sizing:border-box"></textarea>
          <p style="margin:8px 0 0;font-size:0.78rem;color:#64748b">• Nếu khấu trừ = 0 đ: Sàn chuyển thẳng sang hoàn 100% cọc cho khách.<br/>• Nếu khấu trừ &gt; 0 đ: Gửi cho khách xác nhận trước khi Sàn tất toán.</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Gửi đề xuất thanh lý',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#087c28',
      preConfirm: () => {
        const ded = Number((document.getElementById('swal-deduction') as HTMLInputElement)?.value || 0);
        const reason = (document.getElementById('swal-reason') as HTMLTextAreaElement)?.value?.trim() || '';
        if (!Number.isFinite(ded) || ded < 0 || ded > held) {
          Swal.showValidationMessage(`Số tiền khấu trừ phải từ 0 đến ${held.toLocaleString('vi-VN')} đ`);
          return false;
        }
        if (ded > 0 && !reason) {
          Swal.showValidationMessage('Vui lòng nhập lý do khi có khấu trừ cọc');
          return false;
        }
        return { deductionAmount: ded, reason };
      }
    });
    if (!isConfirmed || !value) return;
    try {
      await api.post(`/v1/contracts/${contract.id}/deposit/propose-settlement`, value);
      showToast(value.deductionAmount === 0
        ? 'Đã xác nhận hoàn 100% cọc! Sàn sẽ chuyển trả cọc cho khách.'
        : 'Đã gửi đề xuất khấu trừ cọc cho khách thuê xác nhận.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể gửi đề xuất thanh lý cọc', 'error');
    }
  };

  const handleTerminate = async (contractId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận',
      text: 'Nếu hủy trước ngày nhận phòng, Sàn sẽ giữ lại toàn bộ tiền kỳ đầu đã thu để hoàn cho khách. Bạn không thể hoàn tác sau khi hủy.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý',
      cancelButtonText: 'Hủy',
      customClass: {
        popup: 'swal-popup'
      }
    });

    if (!result.isConfirmed) return;

    try {
      await api.put(`/v1/contracts/${contractId}/terminate`);

      showToast('Đã hủy hợp đồng thành công', 'success');
      setShowDetailPreview(false);
      setSelectedContract(null);
    } catch (err: any) {
      console.error('Lỗi khi hủy hợp đồng:', err);
      showToast(
        err.response?.data?.message || 'Lỗi khi hủy hợp đồng',
        'error'
      );
    }
  };

  const handleDeleteContract = async (contractId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa hợp đồng?',
      text: 'Bạn có chắc chắn muốn xóa hợp đồng này? Tất cả hóa đơn, đánh giá và nhân khẩu liên quan cũng sẽ bị xóa vĩnh viễn. Thao tác này không thể hoàn tác!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Xóa hợp đồng',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#ef4444',
      customClass: {
        popup: 'swal-popup'
      }
    });

    if (!result.isConfirmed) return;

    try {
      await api.delete(`/v1/contracts/${contractId}`);
      showToast('Đã xóa hợp đồng thành công', 'success');
    } catch (err: any) {
      console.error('Lỗi khi xóa hợp đồng:', err);
      showToast(
        err.response?.data?.message || 'Lỗi khi xóa hợp đồng',
        'error'
      );
    }
  };

  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Quản lý Hợp đồng</h2>
        <button className="btn btn-primary" onClick={handleOpenForm}>
          <Plus size={16} /> Tạo hợp đồng mới
        </button>
      </div>

      {showForm && !showPreview && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="auth-card contract-modal-shell" onClick={e => e.stopPropagation()}>
            <div className="modal-header contract-modal-header">
              <h3 style={{ color: 'var(--text-heading)', margin: 0 }}>Soạn Hợp Đồng Thuê Phòng</h3>
              <button type="button" className="close-btn" aria-label="Đóng" onClick={() => setShowForm(false)}>
                <X size={16} />
              </button>
            </div>

            <form className="contract-modal-body" onSubmit={(e) => {
              e.preventDefault();
              if (!formData.tenantCardPreview) {
                showToast('Vui lòng tra cứu khách thuê có đủ thông tin CMND/CCCD trước khi xem hợp đồng.', 'warning');
                return;
              }
              setShowPreview(true);
            }}>
              <datalist id="cmnd-places">
                <option value="Cục Cảnh sát quản lý hành chính về trật tự xã hội" />
                <option value="Cục Cảnh sát đăng ký quản lý cư trú và dữ liệu quốc gia về dân cư" />
                <option value="Bộ Công an" />
              </datalist>

              {/* Bên A */}
              <div style={{ backgroundColor: 'var(--bg-muted)', padding: '1rem', borderRadius: '8px' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--primary)', fontSize: '0.95rem' }}>1. Đại diện bên cho thuê (Bên A)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Họ và tên *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordName" required value={formData.landlordName} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Sinh ngày *</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordDob" required value={formData.landlordDob} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Số điện thoại *</label>
                    <input type="tel" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordPhone" required value={formData.landlordPhone} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>CMND/CCCD số *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordCmnd" required value={formData.landlordCmnd} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Cấp ngày</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordCmndDate" value={formData.landlordCmndDate} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Tại</label>
                    <input type="text" className="input-control" list="cmnd-places" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordCmndPlace" value={formData.landlordCmndPlace} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Nơi đăng ký HKTT *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="landlordHktt" required value={formData.landlordHktt} onChange={handleChange} />
                  </div>
                </div>
              </div>

              {/* Bên B */}
              <div style={{ backgroundColor: 'var(--bg-muted)', padding: '1rem', borderRadius: '8px' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--primary)', fontSize: '0.95rem' }}>2. Bên thuê phòng trọ (Bên B)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Email hoặc SĐT (Đăng ký tài khoản) *</label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem', flex: 1 }} name="tenantEmail" placeholder="Nhập Email hoặc SĐT của khách..." required value={formData.tenantEmail} onChange={handleChange} />
                      <button type="button" onClick={handleSearchTenant} disabled={searchingTenant} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Search size={14} /> {searchingTenant ? 'Đang tìm...' : 'Tra cứu'}
                      </button>
                    </div>
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Họ và tên *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantName" required value={formData.tenantName} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Sinh ngày *</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantDob" required value={formData.tenantDob} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Số điện thoại *</label>
                    <input type="tel" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantPhone" required value={formData.tenantPhone} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="tenant-card-preview" style={{ fontSize: '0.8rem', marginBottom: '4px' }}>CMND/CCCD (4 số cuối)</label>
                    <input id="tenant-card-preview" className="input-control" readOnly value={formData.tenantCardPreview}
                      placeholder="Tra cứu khách thuê" style={{ padding: '6px 8px', fontSize: '0.85rem' }} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Nơi đăng ký HKTT *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantHktt" required value={formData.tenantHktt} onChange={handleChange} />
                  </div>
                  <small style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>
                    Trozi lấy CMND/CCCD từ hồ sơ khách thuê. Chủ trọ chỉ xem được 4 số cuối, kể cả trên bản in.
                  </small>
                </div>
              </div>

              {/* Thông tin phòng & hợp đồng */}
              <div style={{ backgroundColor: 'var(--bg-muted)', padding: '1rem', borderRadius: '8px' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--primary)', fontSize: '0.95rem' }}>3. Thông tin thuê & Thanh toán</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                  <div className="form-group" style={{ gridColumn: '1 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Chọn phòng *</label>
                    <select className="input-control" required name="roomId" value={formData.roomId} style={{ padding: '6px 8px', fontSize: '0.85rem' }}
                      onChange={e => {
                        const room = rooms.find(r => r.id.toString() === e.target.value);
                        setFormData({
                          ...formData,
                          roomId: e.target.value,
                          monthlyRent: room ? room.price : formData.monthlyRent,
                          roomAddress: room ? (room.address || '') : formData.roomAddress,
                          depositAmount: room ? (room.depositAmount ?? room.price ?? formData.depositAmount) : formData.depositAmount,
                          electricityPrice: room?.electricityPrice ?? formData.electricityPrice,
                          waterPrice: room?.waterPrice ?? formData.waterPrice,
                          floorNumber: room?.floorNumber || '',
                          roomNumber: room?.roomNumber || ''
                        });
                      }}
                    >
                      <option value="">-- Chọn phòng --</option>
                      {rooms.map(r => (
                        <option key={r.id} value={r.id}>{r.roomName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ gridColumn: '3 / span 1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Số tầng *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="floorNumber" required value={formData.floorNumber} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '4 / span 1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Số phòng *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="roomNumber" required value={formData.roomNumber} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Địa chỉ chi tiết *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="roomAddress" required value={formData.roomAddress} onChange={handleChange} />
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Giá thuê (đ/tháng) *</label>
                    <input type="number" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="monthlyRent" required value={formData.monthlyRent} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '3 / -1' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Tiền đặt cọc (đ) *</label>
                    <input type="number" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="depositAmount" required value={formData.depositAmount} onChange={handleChange} />
                  </div>

                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Tiền điện (đ/kwh) *</label>
                    <input type="number" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="electricityPrice" required value={formData.electricityPrice} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Tiền nước (đ/người) *</label>
                    <input type="number" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="waterPrice" required value={formData.waterPrice} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '3 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Hình thức thanh toán *</label>
                    <select className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="paymentMethod" required value={formData.paymentMethod} onChange={handleChange}>
                      <option value="Chuyển khoản ngân hàng (VietQR)">Chuyển khoản ngân hàng (VietQR)</option>
                      <option value="Tiền mặt">Tiền mặt</option>
                      <option value="Chuyển khoản hoặc Tiền mặt">Chuyển khoản hoặc Tiền mặt</option>
                      <option value="Ví điện tử (MoMo / ZaloPay)">Ví điện tử (MoMo / ZaloPay)</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ gridColumn: '1 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Ngày bắt đầu *</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="startDate" required value={formData.startDate} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '3 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Ngày kết thúc *</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="endDate" required value={formData.endDate} onChange={handleChange} />
                  </div>
                </div>

                {/* Minh bạch Phí dịch vụ Sàn ngay lúc soạn hợp đồng */}
                {commercial === undefined ? <p role="status">Chưa tải được biểu phí dịch vụ Sàn.</p> : (() => {
                  const rent = Number(formData.monthlyRent) || 0;
                  const deposit = Number(formData.depositAmount) || 0;
                  let months = 0;
                  if (formData.startDate && formData.endDate) {
                    const s = new Date(formData.startDate + 'T00:00:00');
                    const e = new Date(formData.endDate + 'T00:00:00');
                    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e > s) {
                      months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
                      // Match LocalDate.plusMonths when the target month has fewer days.
                      if (e.getDate() < s.getDate()) months -= 1;
                      const lastDay = new Date(s.getFullYear(), s.getMonth() + months + 1, 0).getDate();
                      const anchor = new Date(s.getFullYear(), s.getMonth() + months, Math.min(s.getDate(), lastDay));
                      const remDays = Math.round((e.getTime() - anchor.getTime()) / 86400000);
                      if (remDays >= 15) months += 1;
                    }
                  }
                  const tiers = commercial ? [10, 15, 18, 20, 25] : [5, 6, 7, 8, 10];
                  const base = tiers[months >= 24 ? 4 : months >= 12 ? 3 : months >= 9 ? 2 : months >= 6 ? 1 : 0];
                  const discount = (reputation?.score ?? 0) >= 90 ? 2 : 0;
                  const rate = (base - discount) / 100;
                  const fee = Math.round(rent * rate);
                  const expectedPayout = Math.max(0, rent - fee);
                  return (
                    <div style={{
                      marginTop: '0.9rem',
                      padding: '0.85rem 1rem',
                      borderRadius: '10px',
                      backgroundColor: 'var(--primary-light)',
                      border: '1px solid color-mix(in srgb, var(--primary) 26%, var(--border-color))',
                      fontSize: '0.82rem',
                      lineHeight: 1.5,
                      color: 'var(--text-main)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '4px' }}>
                        <strong style={{ color: 'var(--text-heading)' }}>
                          Phí dịch vụ Sàn & Cơ chế Sàn giữ cọc hợp đồng
                          {discount > 0 && <small style={{display:'block'}}>Ưu đãi uy tín từ {base}% xuống {base - discount}% nếu giữ đủ 90 điểm đến khi ký.</small>}
                        </strong>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--bg-card)', padding: '2px 8px', borderRadius: '999px', border: '1px solid color-mix(in srgb, var(--primary) 25%, var(--border-color))' }}>
                          {months > 0 ? `${months} tháng · ` : ''}Mức phí {Math.round(rate * 100)}%
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1.25rem', margin: '4px 0' }}>
                        <span>
                          Phí Sàn (kỳ 1): <strong style={{ color: 'var(--text-heading)', whiteSpace: 'nowrap' }}>{fee.toLocaleString('vi-VN')} đ</strong>
                        </span>
                        <span>
                          Chủ trọ nhận kỳ 1 (Tiền phòng T1 − Phí Sàn): <strong style={{ color: 'var(--primary)', whiteSpace: 'nowrap' }}>{expectedPayout.toLocaleString('vi-VN')} đ</strong>
                        </span>
                        <span>
                          Cọc HĐ Sàn giữ hộ đến khi thanh lý: <strong style={{ color: 'var(--text-heading)', whiteSpace: 'nowrap' }}>{deposit.toLocaleString('vi-VN')} đ</strong>
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        • Sàn giữ hộ <strong>tiền cọc hợp đồng</strong> đến khi thanh lý (bảo chứng cho cả 2 bên). Kỳ 1 Sàn giải ngân <strong>Tiền phòng tháng 1 − Phí Sàn</strong> sau khi khách nhận phòng. <strong>Từ tháng thứ 2 miễn phí 0%</strong>.<br />
                        • Biểu phí {commercial ? 'thương mại' : 'Beta'} · Dưới 6 tháng {tiers[0]}% · 6–8 tháng {tiers[1]}% · 9–11 tháng {tiers[2]}% · 12–23 tháng {tiers[3]}% · Từ 24 tháng {tiers[4]}%.
                        {commercial && <div>Trozi chi trả quà dọn phòng nếu có. Số tiền chủ trọ nhận giữ nguyên.</div>}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowForm(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary" disabled={commercial === undefined} style={{ flex: 1 }}>
                  <Eye size={16} /> Xem trước Hợp Đồng & In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contract Preview Modal (soạn hợp đồng mới, không dùng chung với ContractDetailModal) */}
      {showPreview && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1100, padding: '1rem'
        }}>
          <div className="auth-card" style={{
            width: '100%', maxWidth: '800px', margin: '0',
            height: '90vh', display: 'flex', flexDirection: 'column'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ margin: 0 }}>Xem trước & In Hợp Đồng</h3>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button className="btn btn-outline btn-sm" onClick={() => setShowPreview(false)}>
                  <X size={16} /> Đóng xem trước
                </button>
                <button className="btn btn-primary btn-sm" onClick={handlePrint} style={{ backgroundColor: '#28a745', borderColor: '#28a745' }}>
                  <Printer size={16} /> In / Xuất PDF
                </button>
                <button className="btn btn-primary btn-sm" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? 'Đang lưu...' : 'Lưu vào hệ thống'}
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '2rem', backgroundColor: '#e5e5e5' }}>
              {/* Print Area */}
              <div ref={printRef} style={{
                backgroundColor: 'white', padding: '40px 50px',
                fontFamily: '"Times New Roman", Times, serif', fontSize: '12pt',
                color: 'black', lineHeight: '1.5',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)', minHeight: '100%'
              }}>
                <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '20px' }}>
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br />
                  Độc lập – Tự do – Hạnh phúc<br />
                  ---o0o---
                </div>

                <h2 style={{ textAlign: 'center', fontSize: '16pt', fontWeight: 'bold', margin: '30px 0 20px 0' }}>HỢP ĐỒNG THUÊ PHÒNG TRỌ</h2>

                <div style={{ marginBottom: '20px' }}>
                  <p>Hôm nay ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm {new Date().getFullYear()}; tại địa chỉ: {formData.roomAddress || '..........................................................'}</p>
                  <p>Chúng tôi gồm:</p>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <p style={{ fontWeight: 'bold' }}>1. Đại diện bên cho thuê phòng trọ (Bên A):</p>
                  <p>Ông/bà: {formData.landlordName || '...................................'} Sinh ngày: {formData.landlordDob || '...........................'}</p>
                  <p>Nơi đăng ký HK: {formData.landlordHktt || '..................................................................................'}</p>
                  <p>CMND/CCCD số: {formData.landlordCmnd || '...........................'} cấp ngày {formData.landlordCmndDate || '...............'} tại: {formData.landlordCmndPlace || '....................'}</p>
                  <p>Số điện thoại: {formData.landlordPhone || '.......................................................................'}</p>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <p style={{ fontWeight: 'bold' }}>2. Bên thuê phòng trọ (Bên B):</p>
                  <p>Ông/bà: {formData.tenantName || '...................................'} Sinh ngày: {formData.tenantDob || '...........................'}</p>
                  <p>Nơi đăng ký HK thường trú: {formData.tenantHktt || '........................................................................'}</p>
                  <p>Số CMND/CCCD: {formData.tenantCardPreview}</p>
                  <p>Số điện thoại: {formData.tenantPhone || '.......................................................................'}</p>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <p>Sau khi bàn bạc trên tinh thần dân chủ, hai bên cùng có lợi, cùng thống nhất như sau:</p>
                  <p>Bên A đồng ý cho bên B thuê 01 phòng ở (Phòng: {formData.roomNumber || '......'}, Tầng: {formData.floorNumber || '......'}) tại địa chỉ: {formData.roomAddress || '.................................................................................'}</p>
                  <p>Giá thuê: <strong>{Number(formData.monthlyRent).toLocaleString('vi-VN') || '..................'} đ/tháng</strong></p>
                  <p>Hình thức thanh toán: {formData.paymentMethod || '......................................................................'}</p>
                  <p>Tiền điện {Number(formData.electricityPrice).toLocaleString('vi-VN') || '..............'} đ/kwh tính theo chỉ số công tơ, thanh toán vào cuối các tháng.</p>
                  <p>Tiền nước: {Number(formData.waterPrice).toLocaleString('vi-VN') || '..............'} đ/người thanh toán vào đầu các tháng.</p>
                  <p>Tiền đặt cọc: {Number(formData.depositAmount).toLocaleString('vi-VN') || '..................................................'}</p>
                  <p>Hợp đồng có giá trị kể từ ngày <strong>{formData.startDate || '...../...../.......'}</strong> đến ngày <strong>{formData.endDate || '...../...../.......'}</strong></p>
                </div>

                <div style={{ marginBottom: '20px' }}>
                  <p style={{ fontWeight: 'bold' }}>TRÁCH NHIỆM CỦA CÁC BÊN</p>
                  <p style={{ fontWeight: 'bold', textDecoration: 'underline' }}>* Trách nhiệm của bên A:</p>
                  <ul style={{ margin: 0, paddingLeft: '20px' }}>
                    <li>Tạo mọi điều kiện thuận lợi để bên B thực hiện theo hợp đồng.</li>
                    <li>Cung cấp nguồn điện, nước, wifi cho bên B sử dụng.</li>
                  </ul>
                  <p style={{ fontWeight: 'bold', textDecoration: 'underline', marginTop: '10px' }}>* Trách nhiệm của bên B:</p>
                  <ul style={{ margin: 0, paddingLeft: '20px' }}>
                    <li>Thanh toán đầy đủ các khoản tiền theo đúng thỏa thuận.</li>
                    <li>Bảo quản các trang thiết bị và cơ sở vật chất của bên A trang bị cho ban đầu (làm hỏng phải sửa, mất phải đền).</li>
                    <li>Không được tự ý sửa chữa, cải tạo cơ sở vật chất khi chưa được sự đồng ý của bên A.</li>
                    <li>Giữ gìn vệ sinh trong và ngoài khuôn viên của phòng trọ.</li>
                    <li>Bên B phải chấp hành mọi quy định của pháp luật Nhà nước và quy định của địa phương.</li>
                    <li>Nếu bên B cho khách ở qua đêm thì phải báo và được sự đồng ý của chủ nhà đồng thời phải chịu trách nhiệm về các hành vi vi phạm pháp luật của khách trong thời gian ở lại.</li>
                  </ul>
                </div>

                <div style={{ marginBottom: '40px' }}>
                  <p style={{ fontWeight: 'bold' }}>TRÁCH NHIỆM CHUNG</p>
                  <ul style={{ margin: 0, paddingLeft: '20px' }}>
                    <li>Hai bên phải tạo điều kiện cho nhau thực hiện hợp đồng.</li>
                    <li>Trong thời gian hợp đồng còn hiệu lực nếu bên nào vi phạm các điều khoản đã thỏa thuận thì bên còn lại có quyền đơn phương chấm dứt hợp đồng; nếu sự vi phạm hợp đồng đó gây tổn thất cho bên bị vi phạm hợp đồng thì bên vi phạm hợp đồng phải bồi thường thiệt hại.</li>
                    <li>Một trong hai bên muốn chấm dứt hợp đồng trước thời hạn thì phải báo trước cho bên kia ít nhất 30 ngày và hai bên phải có sự thống nhất.</li>
                    <li>Bên A phải trả lại tiền đặt cọc cho bên B.</li>
                    <li>Bên nào vi phạm điều khoản chung thì phải chịu trách nhiệm trước pháp luật.</li>
                    <li>Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ một bản.</li>
                  </ul>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 50px' }}>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontWeight: 'bold' }}>ĐẠI DIỆN BÊN B</p>
                    <p style={{ fontStyle: 'italic', fontSize: '10pt' }}>(Ký, ghi rõ họ tên)</p>
                    <div style={{ height: '80px' }}></div>
                    <p style={{ fontWeight: 'bold' }}>{formData.tenantName}</p>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontWeight: 'bold' }}>ĐẠI DIỆN BÊN A</p>
                    <p style={{ fontStyle: 'italic', fontSize: '10pt' }}>(Ký, ghi rõ họ tên)</p>
                    <div style={{ height: '80px' }}></div>
                    <p style={{ fontWeight: 'bold' }}>{formData.landlordName}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ContractDetailModal
        open={showDetailPreview}
        contract={selectedContract}
        onClose={() => { setShowDetailPreview(false); setSelectedContract(null); }}
        showTerminate
        onTerminate={handleTerminate}
      />

      <RoommateManagerModal
        key={roommateContractId}
        open={!!roommateContractId}
        contractId={roommateContractId}
        onClose={() => setRoommateContractId(null)}
      />

      {/* Ô tìm kiếm */}
      {contracts.length > 0 && (
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm theo tên khách, phòng, địa chỉ..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={statusMap} />
      )}

      {contracts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📄</div>
          <h3>Chưa có hợp đồng nào</h3>
          <p>Tạo hợp đồng để quản lý khách thuê hiệu quả hơn.</p>
        </div>
      ) : filteredContracts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có hợp đồng nào phù hợp với từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <>
        <div className="table-container desktop-only-table">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Hợp đồng & Khách thuê</th>
                <th>Phòng trọ</th>
                <th>Thời hạn</th>
                <th>Giá thuê & Cọc</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedContracts.map(contract => {
                const fmtDate = (d?: string) => {
                  if (!d) return '—';
                  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
                  return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
                };
                return (
                <tr key={contract.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-light)', padding: '1px 6px', borderRadius: '6px' }}>
                        #{contract.id}
                      </span>
                      <span style={{ fontWeight: 650, color: 'var(--text-heading)' }}>{contract.tenantName}</span>
                    </div>
                    <div className="table-subtext">📞 {contract.tenantPhone || '—'}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 650, color: 'var(--text-heading)' }}>
                      Phòng {contract.roomNumber || '—'} · {contract.roomName}
                    </div>
                    <div className="table-subtext" title={contract.roomAddress}>{contract.roomAddress}</div>
                  </td>
                  <td className="table-cell-nowrap">
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{fmtDate(contract.startDate)} → {fmtDate(contract.endDate)}</div>
                    <div className="table-subtext">{contract.paymentMethod || 'Chuyển khoản'}</div>
                  </td>
                  <td className="table-cell-nowrap">
                    <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {contract.monthlyRent ? `${contract.monthlyRent.toLocaleString('vi-VN')} đ/tháng` : '—'}
                    </div>
                    <div className="table-subtext">
                      Cọc: {contract.depositAmount?.toLocaleString('vi-VN') || '0'} đ
                    </div>
                    {contract.depositCustodyStatus && contract.depositCustodyStatus !== 'NOT_HELD' && (
                      <div className="table-subtext" style={{ color: contract.depositCustodyStatus === 'DISPUTED' ? 'var(--danger)' : 'var(--primary)', fontWeight: 600 }}>
                        {contract.depositCustodyStatus === 'HELD_BY_PLATFORM' && `🛡️ Sàn giữ cọc ${(contract.heldDepositAmount || 0).toLocaleString('vi-VN')} đ`}
                        {contract.depositCustodyStatus === 'SETTLEMENT_PROPOSED' && '⏳ Chờ khách duyệt thanh lý cọc'}
                        {contract.depositCustodyStatus === 'DISPUTED' && '⚠️ Khách khiếu nại khấu trừ cọc'}
                        {contract.depositCustodyStatus === 'READY_TO_RELEASE' && '✅ Sàn đang tất toán cọc'}
                        {contract.depositCustodyStatus === 'RELEASED' && '✓ Đã tất toán tiền cọc'}
                      </div>
                    )}
                  </td>
                  <td className="table-cell-nowrap">
                    <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {statusMap[contract.status] || contract.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="table-action-group" style={{ justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => { setSelectedContract(contract); setShowDetailPreview(true); }}
                      >
                        <Eye size={14} /> Chi tiết
                      </button>
                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setRoommateContractId(contract.id)}
                        >
                          <Users size={14} /> Nhân khẩu
                        </button>
                      )}
                      {(contract.depositCustodyStatus === 'HELD_BY_PLATFORM' || contract.depositCustodyStatus === 'DISPUTED') && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleProposeDepositSettlement(contract)}
                        >
                          Thanh lý & trả cọc
                        </button>
                      )}
                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc3545', borderColor: '#dc3545' }}
                          onClick={() => handleTerminate(contract.id)}
                        >
                          <X size={14} /> Hủy
                        </button>
                      )}
                      {(contract.status === 'TERMINATED' || contract.status === 'EXPIRED') && (
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc3545', borderColor: '#dc3545' }}
                          onClick={() => handleDeleteContract(contract.id)}
                        >
                          <Trash2 size={14} /> Xóa
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stitch Contract Cards (<= 768px only) */}
        <div className="mobile-only-cards" aria-label="Danh sách hợp đồng di động">
          {displayedContracts.map(contract => {
            const fmtDate = (d?: string) => {
              if (!d) return '—';
              const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
              return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
            };
            return (
              <article key={contract.id} className="m-card">
                <div className="m-card-head-between">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span className="m-req-code">#{contract.id}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="m-card-title">{contract.tenantName}</div>
                      <div className="m-card-sub">{contract.tenantPhone || '—'}</div>
                    </div>
                  </div>
                  <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0, flexShrink: 0 }}>
                    {statusMap[contract.status] || contract.status}
                  </span>
                </div>

                <div className="m-card-divider">
                  <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-heading)' }}>
                    Phòng {contract.roomNumber || '—'} · {contract.roomName}
                  </div>
                  {contract.roomAddress && <div className="m-card-sub">{contract.roomAddress}</div>}

                  <div className="m-mint-grid" style={{ marginTop: '4px' }}>
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Thời hạn</div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-heading)', marginTop: '2px' }}>
                        {fmtDate(contract.startDate)} → {fmtDate(contract.endDate)}
                      </div>
                      <div className="m-card-sub">{contract.paymentMethod || 'Chuyển khoản'}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Giá thuê & Cọc</div>
                      <div className="m-card-price" style={{ fontSize: '13.5px', marginTop: '2px' }}>
                        {contract.monthlyRent ? `${contract.monthlyRent.toLocaleString('vi-VN')} đ/tháng` : '—'}
                      </div>
                      <div className="m-card-sub">Cọc: {contract.depositAmount?.toLocaleString('vi-VN') || '0'} đ</div>
                    </div>
                  </div>

                  {contract.depositCustodyStatus && contract.depositCustodyStatus !== 'NOT_HELD' && (
                    <div style={{ fontSize: '12px', fontWeight: 600, color: contract.depositCustodyStatus === 'DISPUTED' ? 'var(--danger)' : 'var(--primary)', marginTop: '2px' }}>
                      {contract.depositCustodyStatus === 'HELD_BY_PLATFORM' && `🛡️ Sàn giữ cọc ${(contract.heldDepositAmount || 0).toLocaleString('vi-VN')} đ`}
                      {contract.depositCustodyStatus === 'SETTLEMENT_PROPOSED' && '⏳ Chờ khách duyệt thanh lý cọc'}
                      {contract.depositCustodyStatus === 'DISPUTED' && '⚠️ Khách khiếu nại khấu trừ cọc'}
                      {contract.depositCustodyStatus === 'READY_TO_RELEASE' && '✅ Sàn đang tất toán cọc'}
                      {contract.depositCustodyStatus === 'RELEASED' && '✓ Đã tất toán tiền cọc'}
                    </div>
                  )}
                </div>

                <div className="m-card-actions">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { setSelectedContract(contract); setShowDetailPreview(true); }}>
                    <Eye size={14} /> Chi tiết
                  </button>
                  {contract.status === 'ACTIVE' && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setRoommateContractId(contract.id)}>
                      <Users size={14} /> Nhân khẩu
                    </button>
                  )}
                  {(contract.depositCustodyStatus === 'HELD_BY_PLATFORM' || contract.depositCustodyStatus === 'DISPUTED') && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleProposeDepositSettlement(contract)}>
                      Thanh lý cọc
                    </button>
                  )}
                  {contract.status === 'ACTIVE' && (
                    <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc3545', borderColor: '#dc3545', flex: '0 0 auto' }} onClick={() => handleTerminate(contract.id)}>
                      <X size={14} /> Hủy
                    </button>
                  )}
                  {(contract.status === 'TERMINATED' || contract.status === 'EXPIRED') && (
                    <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc3545', borderColor: '#dc3545', flex: '0 0 auto' }} onClick={() => handleDeleteContract(contract.id)}>
                      <Trash2 size={14} /> Xóa
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        </>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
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
    </div>
  );
};
