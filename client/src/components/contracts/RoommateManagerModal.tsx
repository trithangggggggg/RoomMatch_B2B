import React, { useState, useEffect } from 'react';
import { X, Trash2, Users } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { maskedIdentityCard } from '../../utils/identityCard';

interface RoommateManagerModalProps {
  open: boolean;
  contractId: number | null;
  onClose: () => void;
}

export const RoommateManagerModal: React.FC<RoommateManagerModalProps> = ({ open, contractId, onClose }) => {
  const { showToast, user } = useAuth();
  const [roommates, setRoommates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  
  const [formData, setFormData] = useState({
    fullName: '',
    dob: '',
    cmnd: '',
    phoneNumber: ''
  });

  const fetchRoommates = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`/v1/roommates/contract/${contractId}`);
      setRoommates(res.data);
    } catch {
      showToast('Lỗi khi tải danh sách người ở ghép', 'error');
    } finally {
      setLoading(false);
    }
  }, [contractId, showToast]);

  useEffect(() => {
    if (open && contractId) {
      fetchRoommates();
    }
  }, [open, contractId, fetchRoommates]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAdding(true);
      await api.post(`/v1/roommates/contract/${contractId}`, formData);
      showToast('Thêm người ở ghép thành công', 'success');
      setFormData({ fullName: '', dob: '', cmnd: '', phoneNumber: '' });
      fetchRoommates();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi thêm người ở ghép', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: number) => {
    const res = await Swal.fire({
      title: 'Xác nhận xóa nhân khẩu?',
      text: 'Bạn có chắc muốn xóa người ở ghép này khỏi hợp đồng?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
    });
    if (!res.isConfirmed) return;
    try {
      await api.delete(`/v1/roommates/${id}`);
      showToast('Đã xóa', 'success');
      fetchRoommates();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xóa', 'error');
    }
  };

  if (!open || !contractId) return null;

  const today = new Date().toISOString().split('T')[0];

  const formatDob = (dob?: string) => {
    if (!dob) return '—';
    const match = dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : dob;
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1100, padding: '1rem'
    }}>
      <div className="auth-card contract-modal-shell" style={{ width: '100%', maxWidth: '600px', maxHeight: '90vh' }}>
        <div className="modal-header contract-modal-header">
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} /> Quản lý Nhân khẩu
          </h3>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="contract-modal-body">
          <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem', padding: '1rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px', textAlign: 'left' }}>
            <h4 style={{ gridColumn: '1 / -1', margin: '0 0 0.25rem 0', textAlign: 'center' }}>Thêm người mới</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Họ và tên *</label>
              <input className="input-control" placeholder="VD: Nguyễn Văn A" required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Ngày sinh *</label>
              <input type="date" className="input-control" max={today} required value={formData.dob} onChange={e => setFormData({...formData, dob: e.target.value})} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>CMND/CCCD *</label>
              <input className="input-control" autoComplete="off" inputMode="numeric" placeholder="Số CMND/CCCD" required value={formData.cmnd} onChange={e => setFormData({...formData, cmnd: e.target.value})} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Số điện thoại *</label>
              <input className="input-control" placeholder="Số điện thoại" required value={formData.phoneNumber} onChange={e => setFormData({...formData, phoneNumber: e.target.value})} />
            </div>
            <button type="submit" className="btn btn-primary" style={{ gridColumn: '1 / -1' }} disabled={adding}>
              {adding ? 'Đang lưu...' : 'Lưu thông tin'}
            </button>
          </form>

          <h4 style={{ marginBottom: '1rem' }}>Danh sách hiện tại ({roommates.length} người ghép)</h4>
          {loading ? <p>Đang tải...</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {roommates.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>Chưa có người ở ghép nào.</p> : (
                roommates.map((rm) => (
                  <div key={rm.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <div>
                      <strong>{rm.fullName}</strong> - {rm.phoneNumber}<br/>
                      <small style={{ color: 'var(--text-muted)' }}>CMND/CCCD: {user?.role === 'TENANT' ? rm.cmnd : maskedIdentityCard(rm.cmnd)} | Ngày sinh: {formatDob(rm.dob)}</small>
                    </div>
                    <button type="button" onClick={() => handleDelete(rm.id)} className="btn btn-outline" style={{ color: '#dc3545', borderColor: '#dc3545', padding: '6px 10px' }}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
