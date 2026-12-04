import React, { useState, useEffect } from 'react';
import { X, Trash2, Users } from 'lucide-react';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';

interface RoommateManagerModalProps {
  open: boolean;
  contractId: number | null;
  onClose: () => void;
}

export const RoommateManagerModal: React.FC<RoommateManagerModalProps> = ({ open, contractId, onClose }) => {
  const { showToast } = useAuth();
  const [roommates, setRoommates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  
  const [formData, setFormData] = useState({
    fullName: '',
    dob: '',
    cmnd: '',
    phoneNumber: ''
  });

  useEffect(() => {
    if (open && contractId) {
      fetchRoommates();
    }
  }, [open, contractId]);

  const fetchRoommates = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/v1/roommates/contract/${contractId}`);
      setRoommates(res.data);
    } catch (err) {
      showToast('Lỗi khi tải danh sách người ở ghép', 'error');
    } finally {
      setLoading(false);
    }
  };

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
    if (!window.confirm('Bạn có chắc muốn xóa người này?')) return;
    try {
      await api.delete(`/v1/roommates/${id}`);
      showToast('Đã xóa', 'success');
      fetchRoommates();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lỗi khi xóa', 'error');
    }
  };

  if (!open || !contractId) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1100, padding: '1rem'
    }}>
      <div className="auth-card" style={{ width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} /> Quản lý Nhân khẩu
          </h3>
          <button className="btn btn-outline btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem', padding: '1rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px' }}>
          <h4 style={{ gridColumn: '1 / -1', margin: '0 0 0.5rem 0' }}>Thêm người mới</h4>
          <input className="input-control" placeholder="Họ và tên" required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} />
          <input className="input-control" placeholder="Ngày sinh (VD: 15/08/2000)" required value={formData.dob} onChange={e => setFormData({...formData, dob: e.target.value})} />
          <input className="input-control" placeholder="CMND/CCCD" required value={formData.cmnd} onChange={e => setFormData({...formData, cmnd: e.target.value})} />
          <input className="input-control" placeholder="Số điện thoại" required value={formData.phoneNumber} onChange={e => setFormData({...formData, phoneNumber: e.target.value})} />
          <button type="submit" className="btn btn-primary" style={{ gridColumn: '1 / -1' }} disabled={adding}>
            {adding ? 'Đang lưu...' : 'Lưu thông tin'}
          </button>
        </form>

        <h4 style={{ marginBottom: '1rem' }}>Danh sách hiện tại ({roommates.length} người ghép)</h4>
        {loading ? <p>Đang tải...</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {roommates.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>Chưa có người ở ghép nào.</p> : (
              roommates.map((rm) => (
                <div key={rm.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', backgroundColor: 'var(--bg-default)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div>
                    <strong>{rm.fullName}</strong> - {rm.phoneNumber}<br/>
                    <small style={{ color: 'var(--text-muted)' }}>CMND: {rm.cmnd} | Ngày sinh: {rm.dob}</small>
                  </div>
                  <button onClick={() => handleDelete(rm.id)} className="btn btn-outline" style={{ color: '#dc3545', borderColor: '#dc3545', padding: '6px 10px' }}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
