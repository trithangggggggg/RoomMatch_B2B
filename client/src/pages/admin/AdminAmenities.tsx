import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Plus, Edit, Trash2, Save, X, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';

interface Amenity {
  id: number;
  amenityName: string;
  amenityIcon?: string;
}

const PREDEFINED_ICONS = [
  { value: 'wifi', label: 'Wifi (wifi)' },
  { value: 'wind', label: 'Điều hòa / Máy lạnh (wind)' },
  { value: 'thermometer', label: 'Bình nóng lạnh (thermometer)' },
  { value: 'tv', label: 'Tivi (tv)' },
  { value: 'snowflake', label: 'Tủ lạnh (snowflake)' },
  { value: 'car', label: 'Chỗ để xe (car)' },
  { value: 'shield', label: 'An ninh / Bảo vệ (shield)' },
  { value: 'layout', label: 'Ban công (layout)' },
  { value: 'arrow-up-down', label: 'Thang máy (arrow-up-down)' },
  { value: 'washing-machine', label: 'Máy giặt (washing-machine)' },
  { value: 'bed', label: 'Giường ngủ (bed)' },
  { value: 'bath', label: 'Nhà vệ sinh riêng (bath)' },
  { value: 'utensils', label: 'Nhà bếp (utensils)' },
  { value: 'door-closed', label: 'Tủ quần áo (door-closed)' },
];

const formatIconName = (str: string) => {
  if (!str) return 'Check';
  const pascal = str
    .split(/[-_]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  return pascal;
};

export const DynamicIcon: React.FC<{ name: string; size?: number; className?: string; style?: React.CSSProperties }> = ({ name, size = 16, className = '', style }) => {
  const IconComponent = (LucideIcons as any)[formatIconName(name)] || LucideIcons.Check;
  return <IconComponent size={size} className={className} style={style} />;
};

export const AdminAmenities: React.FC = () => {
  const { showToast } = useAuth();
  
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Pagination states
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  // Trạng thái form
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [isCustomIcon, setIsCustomIcon] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const fetchAmenities = async () => {
    try {
      const res = await api.get('/amenities');
      setAmenities(res.data);
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách tiện ích', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAmenities();
  }, []);

  const handleEditClick = (am: Amenity) => {
    setEditingId(am.id);
    setName(am.amenityName);
    const iconName = am.amenityIcon || '';
    setIcon(iconName);
    const isPredefined = PREDEFINED_ICONS.some(item => item.value === iconName);
    setIsCustomIcon(iconName !== '' && !isPredefined);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setName('');
    setIcon('');
    setIsCustomIcon(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Tên tiện ích không được để trống', 'warning');
      return;
    }

    setFormLoading(true);
    try {
      if (editingId) {
        // Cập nhật
        const res = await api.put(`/admin/amenities/${editingId}`, {
          amenityName: name,
          amenityIcon: icon
        });
        setAmenities(prev => prev.map(am => am.id === editingId ? res.data : am));
        showToast('Cập nhật tiện ích thành công', 'success');
        setEditingId(null);
      } else {
        // Tạo mới
        const res = await api.post('/admin/amenities', {
          amenityName: name,
          amenityIcon: icon
        });
        setAmenities(prev => [...prev, res.data]);
        showToast('Thêm tiện ích mới thành công', 'success');
      }
      setName('');
      setIcon('');
      setIsCustomIcon(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Lưu tiện ích thất bại', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa',
      text: 'Bạn có chắc chắn muốn xóa tiện ích này? Các phòng trọ liên kết có thể mất biểu tượng tiện nghi.',
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Xóa',
      cancelButtonText: 'Hủy'
    });
    if (!result.isConfirmed) return;
    
    try {
      await api.delete(`/admin/amenities/${id}`);
      setAmenities(prev => prev.filter(am => am.id !== id));
      showToast('Đã xóa tiện ích thành công', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Xóa tiện ích thất bại', 'error');
    }
  };

  // Lọc và phân trang tiện nghi
  const filteredAmenities = amenities.filter(am => 
    am.amenityName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredAmenities.length / ITEMS_PER_PAGE);
  const displayedAmenities = filteredAmenities.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  return (
    <div>
      <div className="portal-title-row">
        <h2>Quản lý danh mục tiện ích</h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
        {/* Form Add/Edit */}
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '2rem', boxShadow: 'var(--shadow-sm)', height: 'fit-content' }}>
          <h3 style={{ marginBottom: '1.5rem' }}>
            {editingId ? 'Chỉnh sửa tiện ích' : 'Thêm tiện ích mới'}
          </h3>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="amenity-name">Tên tiện ích *</label>
              <input
                type="text"
                id="amenity-name"
                className="input-control"
                placeholder="Ví dụ: Điều hòa, Máy giặt, Nóng lạnh..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={formLoading}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="amenity-icon-select" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Biểu tượng (Icon)</span>
                {icon && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>
                    Xem trước: <DynamicIcon name={icon} size={16} />
                  </span>
                )}
              </label>
              <select
                id="amenity-icon-select"
                className="input-control"
                style={{ appearance: 'auto', cursor: 'pointer' }}
                value={isCustomIcon ? 'custom' : icon}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    setIsCustomIcon(true);
                    setIcon('');
                  } else {
                    setIsCustomIcon(false);
                    setIcon(val);
                  }
                }}
                disabled={formLoading}
              >
                <option value="">-- Chọn biểu tượng --</option>
                {PREDEFINED_ICONS.map(item => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
                <option value="custom">Nhập mã Lucide Icon khác...</option>
              </select>

              {isCustomIcon && (
                <div style={{ marginTop: '0.5rem' }}>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Nhập chính xác tên Lucide Icon (ví dụ: Sofa, Key...)"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    disabled={formLoading}
                  />
                  <small style={{ display: 'block', marginTop: '0.25rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Bạn có thể tìm mã icon tại <a href="https://lucide.dev/icons" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', color: 'var(--primary)' }}>lucide.dev</a>
                  </small>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
              {editingId && (
                <button type="button" onClick={handleCancelEdit} className="btn btn-outline" style={{ flex: 1 }} disabled={formLoading}>
                  <X size={16} /> Hủy
                </button>
              )}
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={formLoading}>
                {editingId ? <Save size={16} /> : <Plus size={16} />}
                {editingId ? 'Cập nhật' : 'Thêm mới'}
              </button>
            </div>
          </form>
        </div>

        {/* List table */}
        <div>
          {/* Ô tìm kiếm */}
          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <input
              type="text"
              placeholder="Tìm kiếm tiện ích..."
              className="input-control"
              style={{ paddingLeft: '2.5rem' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>

          {loading ? (
            <p style={{ color: 'var(--text-muted)' }}>Đang tải danh mục tiện nghi...</p>
          ) : filteredAmenities.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
              Chưa có danh mục tiện ích nào được tạo hoặc không tìm thấy kết quả.
            </div>
          ) : (
            <div>
              <div className="table-container" style={{ marginTop: 0 }}>
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Tên tiện ích</th>
                      <th>Mã Icon</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedAmenities.map(am => (
                      <tr key={am.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: 'var(--text-heading)' }}>
                            <DynamicIcon name={am.amenityIcon || 'check'} size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                            <span>{am.amenityName}</span>
                          </div>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{am.amenityIcon || '_'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              onClick={() => handleEditClick(am)}
                              className="btn btn-outline btn-sm"
                              title="Sửa"
                            >
                              <Edit size={12} />
                            </button>
                            <button 
                              onClick={() => handleDelete(am.id)}
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)' }}
                              title="Xóa"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Phân trang */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1.5rem' }}>
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  >
                    <ChevronLeft size={16} /> Trước
                  </button>
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    Trang {currentPage} / {totalPages}
                  </span>
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  >
                    Sau <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

