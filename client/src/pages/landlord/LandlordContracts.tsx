import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Plus, Printer, X, Eye, Search, Users, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import './../../index.css';
import { ContractDetailModal } from '../../components/contracts/ContractDetailModal';
import { RoommateManagerModal } from '../../components/contracts/RoommateManagerModal';
import { useNavigate } from 'react-router-dom';


export const LandlordContracts: React.FC = () => {
  const { showToast, user } = useAuth();
  const navigate = useNavigate();
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const statusMap: Record<string, string> = {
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
    tenantName: '',
    tenantDob: '',
    tenantHktt: '',
    tenantCmnd: '',
    tenantCmndDate: '',
    tenantCmndPlace: '',
    tenantPhone: '',
    // Contract
    floorNumber: '',
    roomNumber: '',
    roomAddress: '',
    monthlyRent: '',
    paymentMethod: 'Tiền mặt',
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

  const fetchContracts = async () => {
    try {
      const res = await api.get(`/v1/contracts/landlord?size=1000`);
      setContracts(res.data.content || []);
    } catch (err) {
      showToast('Không thể tải danh sách hợp đồng', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContracts();
  }, [showToast]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredContracts = contracts.filter(c => 
    c.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.tenantName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.tenantPhone?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredContracts.length / ITEMS_PER_PAGE);
  const displayedContracts = filteredContracts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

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

    setShowForm(true);
    try {
      const res = await api.get('/rooms/my-listings?size=100');
      let roomData = Array.isArray(res.data) ? res.data : (res.data.content || []);
      // Chỉ hiện những phòng chưa được cho thuê
      roomData = roomData.filter((r: any) => r.status === 'DISPLAYING' || r.status === 'TEMPORARILY_HIDDEN');
      setRooms(roomData);

      if (roomData && roomData.length > 0) {
        setFormData(prev => ({
          ...prev,
          roomId: roomData[0].id,
          roomAddress: (roomData[0].roomName ? roomData[0].roomName + ', ' : '') + (roomData[0].address || ''),
          monthlyRent: roomData[0].price || '',
          floorNumber: roomData[0].floorNumber || '',
          roomNumber: roomData[0].roomNumber || '',
          landlordName: user?.fullName || '',
          landlordPhone: user?.phoneNumber || '',
          landlordDob: user?.dob || '',
          landlordHktt: user?.hktt || '',
          landlordCmnd: user?.idCardNumber || '',
          landlordCmndDate: user?.idCardDate || '',
          landlordCmndPlace: user?.idCardPlace || ''
        }));
      }
    } catch (err) {
      showToast('Không thể tải danh sách phòng', 'error');
    }
  };

  const handlePrint = () => {
    if (printRef.current) {
      const printContents = printRef.current.innerHTML;
      const originalContents = document.body.innerHTML;
      document.body.innerHTML = printContents;
      window.print();
      document.body.innerHTML = originalContents;
      window.location.reload(); // Reload to restore React app state
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.ekycStatus !== 'VERIFIED') {
      showToast('Tài khoản của bạn chưa được xác minh eKYC', 'error');
      return;
    }
    setSubmitting(true);
    try {
      // Gọi API để lưu backend theo đúng cấu trúc entity của Contract.java
      // Lưu ý: Backend hiện tại chỉ nhận một số trường nhất định, ta sẽ lưu các thông tin còn lại vào 'notes' hoặc update backend sau
      await api.post('/v1/contracts/landlord', {
        roomId: Number(formData.roomId),
        tenantEmailOrPhone: formData.tenantEmail || 'no-email@example.com',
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
        tenantCmnd: formData.tenantCmnd,
        tenantCmndDate: formData.tenantCmndDate,
        tenantCmndPlace: formData.tenantCmndPlace,
        floorNumber: formData.floorNumber,
        roomNumber: formData.roomNumber,
        paymentMethod: formData.paymentMethod,
        electricityPrice: Number(formData.electricityPrice),
        waterPrice: Number(formData.waterPrice),
        notes: formData.notes
      });
      showToast('Lưu hợp đồng thành công', 'success');
      setShowForm(false);
      setShowPreview(false); 
      fetchContracts();
    } catch (err: any) {
      console.error('Lỗi khi lưu hợp đồng:', err.response?.data || err);  // ← thêm để debug sau này
      showToast(err.response?.data?.message || 'Lỗi khi lưu hợp đồng', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const [searchingTenant, setSearchingTenant] = useState(false);

  const handleSearchTenant = async () => {
    if (!formData.tenantEmail) {
      showToast('Vui lòng nhập Email hoặc SĐT của khách thuê', 'error');
      return;
    }
    setSearchingTenant(true);
    try {
      const res = await api.get(`/users/search-tenant?identifier=${formData.tenantEmail}`);
      const tenantData = res.data;
      setFormData(prev => ({
        ...prev,
        tenantName: tenantData.fullName || '',
        tenantDob: tenantData.dob || '',
        tenantHktt: tenantData.hktt || '',
        tenantCmnd: tenantData.cmnd || '',
        tenantCmndDate: tenantData.cmndDate || '',
        tenantCmndPlace: tenantData.cmndPlace || '',
        tenantPhone: tenantData.phoneNumber || '',
        tenantEmail: tenantData.email || prev.tenantEmail
      }));
      showToast('Đã tìm thấy thông tin khách thuê hợp lệ (Đã eKYC)', 'success');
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

  const handleTerminate = async (contractId: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận',
      text: 'Bạn có chắc chắn muốn hủy hợp đồng này? Hành động này không thể hoàn tác.',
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
      fetchContracts();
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
      fetchContracts();
    } catch (err: any) {
      console.error('Lỗi khi xóa hợp đồng:', err);
      showToast(
        err.response?.data?.message || 'Lỗi khi xóa hợp đồng',
        'error'
      );
    }
  };

  if (loading) {
    return <div style={{ padding: '2rem' }}>Đang tải danh sách hợp đồng...</div>;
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
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, backdropFilter: 'blur(4px)',
          animation: 'fadeIn 0.2s ease-out',
          padding: '2rem'
        }}>
          <div className="auth-card" style={{
            width: '100%', maxWidth: '900px', margin: '0',
            maxHeight: '90vh', overflowY: 'auto',
            animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ color: 'var(--text-heading)', margin: 0 }}>Soạn Hợp Đồng Thuê Phòng</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)' }}>×</button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); setShowPreview(true); }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>CMND/CCCD số *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantCmnd" required value={formData.tenantCmnd} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Cấp ngày</label>
                    <input type="date" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantCmndDate" value={formData.tenantCmndDate} onChange={handleChange} />
                  </div>
                  <div className="form-group">
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Tại</label>
                    <input type="text" className="input-control" list="cmnd-places" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantCmndPlace" value={formData.tenantCmndPlace} onChange={handleChange} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / span 2' }}>
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Nơi đăng ký HKTT *</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="tenantHktt" required value={formData.tenantHktt} onChange={handleChange} />
                  </div>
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
                          roomAddress: room ? (room.roomName ? room.roomName + ', ' : '') + (room.address || '') : formData.roomAddress,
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
                    <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Hình thức thanh toán</label>
                    <input type="text" className="input-control" style={{ padding: '6px 8px', fontSize: '0.85rem' }} name="paymentMethod" required value={formData.paymentMethod} onChange={handleChange} />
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
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowForm(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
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
                  <p>Số CMND/CCCD: {formData.tenantCmnd || '...........................'} cấp ngày {formData.tenantCmndDate || '...............'} tại: {formData.tenantCmndPlace || '....................'}</p>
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
        open={!!roommateContractId}
        contractId={roommateContractId}
        onClose={() => setRoommateContractId(null)}
      />

      {/* Ô tìm kiếm */}
      {contracts.length > 0 && (
        <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
          <input
            type="text"
            placeholder="Tìm theo tên khách, phòng, địa chỉ..."
            className="input-control"
            style={{ paddingLeft: '2.5rem' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>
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
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th style={{ width: '200px' }}>Khách thuê</th>
                <th>Phòng</th>
                <th style={{ width: '180px' }}>Thời hạn</th>
                <th style={{ width: '120px' }}>Tiền cọc</th>
                <th style={{ width: '140px' }}>Trạng thái</th>
                <th style={{ width: '280px' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedContracts.map(contract => (
                <tr key={contract.id}>
                  <td>
                    <span style={{ fontWeight: 600 }}>{contract.tenantName}</span>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{contract.tenantPhone}</div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600 }}>Phòng {contract.roomNumber || '—'}</span>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-heading)', marginTop: '2px' }}>{contract.roomName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{contract.roomAddress}</div>
                  </td>
                  <td>{contract.startDate} đến {contract.endDate}</td>
                  <td>{contract.depositAmount?.toLocaleString('vi-VN')} đ</td>
                  <td>
                    <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {statusMap[contract.status] || contract.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => { setSelectedContract(contract); setShowDetailPreview(true); }}
                      >
                        <Eye size={14} /> Xem chi tiết
                      </button>
                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setRoommateContractId(contract.id)}
                        >
                          <Users size={14} /> Nhân khẩu
                        </button>
                      )}
                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc3545', borderColor: '#dc3545' }}
                          onClick={() => handleTerminate(contract.id)}
                        >
                          <X size={14} /> Hủy hợp đồng
                        </button>
                      )}
                      {(contract.status === 'TERMINATED' || contract.status === 'EXPIRED') && (
                        <button
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc3545', borderColor: '#dc3545' }}
                          onClick={() => handleDeleteContract(contract.id)}
                        >
                          <Trash2 size={14} /> Xóa hợp đồng
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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