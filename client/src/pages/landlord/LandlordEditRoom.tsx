import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { Save, ArrowLeft, MapPin, Trash2 } from 'lucide-react';
import api from '../../apis/axiosClient';
import { roomMediaUrl, isRoomVideo, uploadRoomFile } from '../../apis/roomMedia';
import { RoomMediaPicker } from '../../components/RoomMediaPicker';
import { MapPicker } from '../../components/MapPicker';

interface Amenity {
  id: number;
  amenityName: string;
}

export const LandlordEditRoom: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useAuth();
  const navigate = useNavigate();

  // Basic Info
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState('SINGLE');
  const [area, setArea] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');
  const [floorNumber, setFloorNumber] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  
  // Location
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(21.0285);
  const [longitude, setLongitude] = useState(105.8542);
  
  // Costs
  const [price, setPrice] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [electricityPrice, setElectricityPrice] = useState('');
  const [waterPrice, setWaterPrice] = useState('');
  const [internetPrice, setInternetPrice] = useState('');
  const [cleaningFee, setCleaningFee] = useState('');
  const [parkingFee, setParkingFee] = useState('');

  // Details
  const [description, setDescription] = useState('');
  const [roomStatus, setRoomStatus] = useState('');
  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<Set<number>>(new Set());
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingImages, setExistingImages] = useState<Array<{ id: number; imageUrl: string; isCover?: boolean }>>([]);
  const [deletingImageId, setDeletingImageId] = useState<number | null>(null);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  // Auto-geocode state
  const [isGeocodingAddress, setIsGeocodingAddress] = useState(false);

  useEffect(() => {
    const fetchRoomAndAmenities = async () => {
      try {
        const amenitiesRes = await api.get('/amenities');
        setAllAmenities(amenitiesRes.data);

        const roomRes = await api.get(`/rooms/${id}`);
        const room = roomRes.data;
        
        setRoomName(room.roomName || '');
        setRoomType(room.roomType || 'SINGLE');
        setArea(room.area != null ? String(room.area) : '');
        setMaxCapacity(room.maxCapacity != null ? String(room.maxCapacity) : '');
        setFloorNumber(room.floorNumber != null ? String(room.floorNumber) : '');
        setRoomNumber(room.roomNumber || '');

        setAddress(room.address || '');
        if (room.latitude) setLatitude(room.latitude);
        if (room.longitude) setLongitude(room.longitude);

        setPrice(room.price != null ? String(room.price) : '');
        setDepositAmount(room.depositAmount != null ? String(room.depositAmount) : '');
        setElectricityPrice(room.electricityPrice != null ? String(room.electricityPrice) : '');
        setWaterPrice(room.waterPrice != null ? String(room.waterPrice) : '');
        setInternetPrice(room.internetPrice != null ? String(room.internetPrice) : '');
        setCleaningFee(room.cleaningFee != null ? String(room.cleaningFee) : '');
        setParkingFee(room.parkingFee != null ? String(room.parkingFee) : '');

        setDescription(room.description || '');
        setRoomStatus(room.status);
        setExistingImages(room.images || []);
        
        const selectedIds = new Set<number>(room.amenities.map((a: any) => a.id));
        setSelectedAmenities(selectedIds);
      } catch (err: any) {
        showToast('Không thể tải thông tin phòng', 'error');
        navigate('/landlord/rooms');
      } finally {
        setLoading(false);
      }
    };
    fetchRoomAndAmenities();
  }, [id]);

  const handleDeleteExistingImage = async (imageId: number) => {
    setDeletingImageId(imageId);
    try {
      await api.delete(`/rooms/images/${imageId}`);
      setExistingImages(prev => prev.filter(img => img.id !== imageId));
      showToast('Đã xóa ảnh/video phòng', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể xóa ảnh', 'error');
    } finally {
      setDeletingImageId(null);
    }
  };

  const handleAmenityChange = (id: number) => {
    const updated = new Set(selectedAmenities);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedAmenities(updated);
  };

  const handleAddressBlur = () => {
    if (address.trim().length >= 5) {
      geocodeAddress(address);
    }
  };

  const geocodeAddress = async (addr: string) => {
    setIsGeocodingAddress(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          addr + ', Việt Nam'
        )}&limit=1&accept-language=vi&email=rikkei@example.com`
      );
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setLatitude(parseFloat(data[0].lat));
        setLongitude(parseFloat(data[0].lon));
        showToast('Đã tìm thấy vị trí từ địa chỉ, bản đồ đã cập nhật!', 'success');
      }
    } catch (err) {
      console.error('Geocoding failed:', err);
    } finally {
      setIsGeocodingAddress(false);
    }
  };

  const handleFindOnMap = () => {
    if (address.trim().length < 3) {
      showToast('Vui lòng nhập địa chỉ trước', 'warning');
      return;
    }
    geocodeAddress(address);
  };

  const handleAddressSuggestion = (suggestedAddress: string) => {
    setAddress(suggestedAddress);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName || !address || !area || !price) {
      showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        roomName,
        roomType,
        address,
        area: Number(area),
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
        floorNumber: floorNumber ? Number(floorNumber) : null,
        roomNumber,
        price: Number(price),
        depositAmount: depositAmount ? Number(depositAmount) : null,
        electricityPrice: electricityPrice ? Number(electricityPrice) : null,
        waterPrice: waterPrice ? Number(waterPrice) : null,
        internetPrice: internetPrice ? Number(internetPrice) : null,
        cleaningFee: cleaningFee ? Number(cleaningFee) : null,
        parkingFee: parkingFee ? Number(parkingFee) : null,
        description,
        latitude,
        longitude,
        amenityIds: Array.from(selectedAmenities)
      };

      await api.put(`/rooms/${id}`, payload);

      if (newFiles.length > 0 && id) {
        const hasExistingCover = existingImages.some(img => img.isCover && !isRoomVideo(img.imageUrl));
        const firstNewPhoto = hasExistingCover ? null : newFiles.find(file => !file.type.startsWith('video/')) ?? null;
        for (const [index, file] of newFiles.entries()) {
          try {
            await uploadRoomFile(Number(id), file, file === firstNewPhoto);
          } catch (uploadErr: any) {
            showToast(
              `Đã lưu thông tin phòng và tải ${index}/${newFiles.length} tệp mới. ${uploadErr.response?.data?.message || 'Tải tệp thất bại.'}`,
              'warning'
            );
            navigate('/landlord/rooms');
            return;
          }
        }
      }

      showToast('Cập nhật thông tin phòng thành công!', 'success');
      navigate('/landlord/rooms');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Cập nhật thất bại', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div>
      <div className="portal-title-row" style={{ justifyContent: 'flex-start', gap: '1rem' }}>
        <button onClick={() => navigate('/landlord/rooms')} className="btn btn-outline btn-sm">
          <ArrowLeft size={16} /> Quay lại
        </button>
        <h2>Chỉnh sửa thông tin phòng</h2>
      </div>

      <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', boxShadow: 'var(--shadow-sm)' }}>
        <form onSubmit={handleSubmit}>
          
          {roomStatus === 'RENTED' && (
            <div style={{
              backgroundColor: 'var(--warning-glow)',
              color: 'var(--warning)',
              padding: '0.75rem',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontWeight: 500,
              marginBottom: '1.5rem',
              border: '1px solid var(--warning)'
            }}>
              Lưu ý: Phòng đang trong trạng thái Đã cho thuê. Bạn không thể thay đổi giá thuê theo quy định.
            </div>
          )}

          {/* Section 1: Basic Info */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', color: 'var(--text-heading)' }}>1. Thông tin cơ bản</h3>
          
          <div className="form-group">
            <label htmlFor="roomName">Tiêu đề / Tên phòng *</label>
            <input
              type="text"
              id="roomName"
              className="input-control"
              placeholder="Ví dụ: Phòng trọ cao cấp khép kín ngõ 155 Cầu Giấy"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label htmlFor="roomType">Loại phòng</label>
              <select id="roomType" className="input-control" value={roomType} onChange={(e) => setRoomType(e.target.value)} disabled={saving}>
                <option value="SINGLE">Phòng đơn</option>
                <option value="DOUBLE">Phòng đôi</option>
                <option value="STUDIO">Studio</option>
                <option value="APARTMENT">Chung cư mini</option>
                <option value="DORM">Ký túc xá/Sleepbox</option>
                <option value="HOUSE">Nhà nguyên căn</option>
              </select>
            </div>
            
            <div className="form-group">
              <label htmlFor="area">Diện tích (m²) *</label>
              <input
                type="number"
                id="area"
                className="input-control"
                placeholder="Ví dụ: 25"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                disabled={saving}
                min="0"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="maxCapacity">Sức chứa (người)</label>
              <input
                type="number"
                id="maxCapacity"
                className="input-control"
                placeholder="Tối đa"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                disabled={saving}
                min="0"
              />
            </div>

            <div className="form-group">
              <label htmlFor="floorNumber">Tầng số</label>
              <input
                type="number"
                id="floorNumber"
                className="input-control"
                placeholder="Tầng mấy"
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="roomNumber">Số phòng</label>
              <input
                type="text"
                id="roomNumber"
                className="input-control"
                placeholder="Ví dụ: P503, P102..."
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          {/* Section 2: Location */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>2. Vị trí</h3>

          <div className="form-group">
            <label htmlFor="address">Địa chỉ cụ thể *</label>
            <div className="address-lookup-row" style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                id="address"
                className="input-control"
                placeholder="Số nhà, ngõ ngách, đường, quận huyện, thành phố"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onBlur={handleAddressBlur}
                disabled={saving}
                required
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleFindOnMap}
                disabled={saving || isGeocodingAddress}
                style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}
              >
                <MapPin size={14} />
                {isGeocodingAddress ? 'Đang tìm...' : 'Tìm trên bản đồ'}
              </button>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label>Ghim vị trí trên bản đồ *</label>
            <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Tìm kiếm địa chỉ, click ghim trực tiếp trên bản đồ, hoặc dùng vị trí GPS hiện tại.
            </span>
            <MapPicker 
              latitude={latitude} 
              longitude={longitude} 
              onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }}
              onAddressSuggestion={handleAddressSuggestion}
            />
          </div>

          {/* Section 3: Costs */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>3. Giá & Chi phí</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label htmlFor="price">Giá thuê hàng tháng (VNĐ) *</label>
              <input
                type="number"
                id="price"
                className="input-control"
                placeholder="Ví dụ: 3000000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={saving || roomStatus === 'RENTED'}
                min="0"
                required
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="depositAmount">Tiền cọc (VNĐ)</label>
              <input
                type="number"
                id="depositAmount"
                className="input-control"
                placeholder="Ví dụ: 3000000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                disabled={saving}
                min="0"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem', backgroundColor: 'var(--bg-app)', padding: '1rem', borderRadius: '8px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="electricityPrice">Giá điện (VNĐ/kWh)</label>
              <input type="number" id="electricityPrice" className="input-control" placeholder="3500" value={electricityPrice} onChange={(e) => setElectricityPrice(e.target.value)} disabled={saving} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="waterPrice">Giá nước (VNĐ/m³)</label>
              <input type="number" id="waterPrice" className="input-control" placeholder="25000" value={waterPrice} onChange={(e) => setWaterPrice(e.target.value)} disabled={saving} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="internetPrice">Mạng/Tháng (VNĐ)</label>
              <input type="number" id="internetPrice" className="input-control" placeholder="100000" value={internetPrice} onChange={(e) => setInternetPrice(e.target.value)} disabled={saving} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="cleaningFee">Phí dịch vụ/Tháng</label>
              <input type="number" id="cleaningFee" className="input-control" placeholder="50000" value={cleaningFee} onChange={(e) => setCleaningFee(e.target.value)} disabled={saving} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="parkingFee">Gửi xe/Tháng</label>
              <input type="number" id="parkingFee" className="input-control" placeholder="100000" value={parkingFee} onChange={(e) => setParkingFee(e.target.value)} disabled={saving} min="0" />
            </div>
          </div>

          {/* Section 4: Details */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>4. Tiện ích & Mô tả</h3>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label>Tiện ích phòng trọ</label>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: '0.75rem',
              backgroundColor: 'var(--bg-app)',
              padding: '1rem',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              maxHeight: '180px',
              overflowY: 'auto'
            }}>
              {allAmenities.map(am => (
                <label key={am.id} className="amenity-checkbox-label">
                  <input
                    type="checkbox"
                    checked={selectedAmenities.has(am.id)}
                    onChange={() => handleAmenityChange(am.id)}
                    disabled={saving}
                  />
                  <span>{am.amenityName}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Mô tả thêm</label>
            <small>Không ghi số điện thoại, liên kết Zalo, Facebook hoặc lời mời giao dịch ngoài Trozi.</small>
            <textarea
              id="description"
              rows={5}
              className="input-control"
              placeholder="Giờ giấc tự do, không chung chủ, có camera an ninh..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
            />
          </div>

          {/* Section 5: Existing & New Room Media */}
          <div style={{ marginTop: '2rem' }}>
            <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem', color: 'var(--text-heading)' }}>
              5. Ảnh &amp; Video phòng ({existingImages.length + newFiles.length}/10)
            </h3>

            {existingImages.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                {existingImages.map((img) => (
                  <div key={img.id} style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: img.isCover ? '2px solid var(--primary)' : '1px solid var(--border-color)', aspectRatio: '4 / 3', backgroundColor: '#111' }}>
                    {isRoomVideo(img.imageUrl) ? (
                      <video src={roomMediaUrl(img.imageUrl)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted controls />
                    ) : (
                      <img src={roomMediaUrl(img.imageUrl)} alt="Ảnh phòng" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                    {img.isCover && (
                      <span style={{ position: 'absolute', top: '6px', left: '6px', background: 'var(--primary)', color: '#fff', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                        Ảnh bìa
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={deletingImageId === img.id}
                      onClick={() => handleDeleteExistingImage(img.id)}
                      title="Xóa ảnh/video này"
                      style={{ position: 'absolute', top: '6px', right: '6px', background: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {existingImages.length < 10 ? (
              <RoomMediaPicker
                files={newFiles}
                onChange={setNewFiles}
                disabled={saving}
                slots={Math.max(0, 10 - existingImages.length)}
              />
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Đã đạt tối đa 10 ảnh/video. Hãy xóa bớt tệp cũ nếu muốn tải lên tệp mới.
              </p>
            )}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '2rem', padding: '1rem', fontSize: '1.1rem' }} disabled={saving}>
            <Save size={20} /> {saving ? 'Đang lưu...' : 'Cập nhật thông tin'}
          </button>
        </form>
      </div>
    </div>
  );
};
