import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { Save, ArrowLeft, MapPin, ShieldAlert } from 'lucide-react';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { MapPicker } from '../../components/MapPicker';

interface Amenity {
  id: number;
  amenityName: string;
}

export const LandlordAddRoom: React.FC = () => {
  const { showToast, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && user.ekycStatus !== 'VERIFIED') {
      Swal.fire({
        title: 'Yêu cầu xác minh danh tính (eKYC)',
        text: 'Tài khoản của bạn chưa được xác minh eKYC. Bạn cần hoàn tất xác minh eKYC trước khi đăng bài phòng trọ.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Xác minh ngay',
        cancelButtonText: 'Quay lại',
        customClass: { popup: 'swal-popup' }
      }).then((result) => {
        if (result.isConfirmed) {
          navigate('/landlord/profile');
        }
      });
    }
  }, [user, navigate]);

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
  const [allAmenities, setAllAmenities] = useState<Amenity[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<Set<number>>(new Set());
  
  // Images
  const [images, setImages] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Auto-geocode state
  const [isGeocodingAddress, setIsGeocodingAddress] = useState(false);

  useEffect(() => {
    const fetchAmenities = async () => {
      try {
        const res = await api.get('/amenities');
        setAllAmenities(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchAmenities();
  }, []);

  const handleAmenityChange = (id: number) => {
    const updated = new Set(selectedAmenities);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedAmenities(updated);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setImages((prev) => [...prev, ...filesArray]);
      
      const newPreviews = filesArray.map(file => URL.createObjectURL(file));
      setPreviewUrls((prev) => [...prev, ...newPreviews]);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setPreviewUrls(prev => prev.filter((_, i) => i !== index));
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
    if (!address.trim()) {
      setAddress(suggestedAddress);
    } else {
      setAddress(suggestedAddress);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.ekycStatus !== 'VERIFIED') {
      Swal.fire({
        title: 'Yêu cầu xác minh danh tính (eKYC)',
        text: 'Tài khoản của bạn chưa được xác minh eKYC. Bạn cần xác minh danh tính trước khi đăng bài phòng trọ.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Xác minh ngay',
        cancelButtonText: 'Hủy',
        customClass: { popup: 'swal-popup' }
      }).then((result) => {
        if (result.isConfirmed) {
          navigate('/landlord/profile');
        }
      });
      return;
    }

    if (!roomName || !address || !area || !price) {
      showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'warning');
      return;
    }

    setLoading(true);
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

      const roomRes = await api.post('/rooms', payload);
      const roomId = roomRes.data.id;

      if (images.length > 0) {
        showToast('Đang tải hình ảnh lên hệ thống...', 'success');
        for (let i = 0; i < images.length; i++) {
          const formData = new FormData();
          formData.append('file', images[i]);
          formData.append('isCover', i === 0 ? 'true' : 'false');
          
          await api.post(`/rooms/${roomId}/images`, formData, {
            headers: {
              'Content-Type': 'multipart/form-data'
            }
          });
        }
      }

      showToast('Đăng tin và tải ảnh thành công! Phòng ở trạng thái Bản nháp.', 'success');
      navigate('/landlord/rooms');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Đăng tin thất bại', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {user?.ekycStatus !== 'VERIFIED' && (
        <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', border: '1px solid var(--danger)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', maxWidth: '800px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShieldAlert color="var(--danger)" size={24} />
            <div>
              <strong style={{ color: 'var(--danger)', fontSize: '0.95rem' }}>Tài khoản chưa xác minh danh tính (eKYC)</strong>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Vui lòng xác minh eKYC để có thể hoàn tất đăng tin phòng trọ này.</p>
            </div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/landlord/profile')}>
            Xác minh ngay
          </button>
        </div>
      )}

      <div className="portal-title-row" style={{ justifyContent: 'flex-start', gap: '1rem' }}>
        <button onClick={() => navigate('/landlord/rooms')} className="btn btn-outline btn-sm">
          <ArrowLeft size={16} /> Quay lại
        </button>
        <h2>Đăng tin phòng trọ mới</h2>
      </div>

      <div style={{ maxWidth: '800px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '2rem', boxShadow: 'var(--shadow-sm)' }}>
        <form onSubmit={handleSubmit}>
          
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
              disabled={loading}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label htmlFor="roomType">Loại phòng</label>
              <select id="roomType" className="input-control" value={roomType} onChange={(e) => setRoomType(e.target.value)} disabled={loading}>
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
                disabled={loading}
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
                disabled={loading}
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
                disabled={loading}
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
                disabled={loading}
              />
            </div>
          </div>

          {/* Section 2: Location */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>2. Vị trí</h3>

          <div className="form-group">
            <label htmlFor="address">Địa chỉ cụ thể *</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                id="address"
                className="input-control"
                placeholder="Số nhà, ngõ ngách, đường, quận huyện, thành phố"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onBlur={handleAddressBlur}
                disabled={loading}
                required
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleFindOnMap}
                disabled={loading || isGeocodingAddress}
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
                disabled={loading}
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
                disabled={loading}
                min="0"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem', backgroundColor: 'var(--bg-app)', padding: '1rem', borderRadius: '8px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="electricityPrice">Giá điện (VNĐ/kWh)</label>
              <input type="number" id="electricityPrice" className="input-control" placeholder="3500" value={electricityPrice} onChange={(e) => setElectricityPrice(e.target.value)} disabled={loading} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="waterPrice">Giá nước (VNĐ/m³)</label>
              <input type="number" id="waterPrice" className="input-control" placeholder="25000" value={waterPrice} onChange={(e) => setWaterPrice(e.target.value)} disabled={loading} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="internetPrice">Mạng/Tháng (VNĐ)</label>
              <input type="number" id="internetPrice" className="input-control" placeholder="100000" value={internetPrice} onChange={(e) => setInternetPrice(e.target.value)} disabled={loading} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="cleaningFee">Phí dịch vụ/Tháng</label>
              <input type="number" id="cleaningFee" className="input-control" placeholder="50000" value={cleaningFee} onChange={(e) => setCleaningFee(e.target.value)} disabled={loading} min="0" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="parkingFee">Gửi xe/Tháng</label>
              <input type="number" id="parkingFee" className="input-control" placeholder="100000" value={parkingFee} onChange={(e) => setParkingFee(e.target.value)} disabled={loading} min="0" />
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
                    disabled={loading}
                  />
                  <span>{am.amenityName}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Mô tả thêm</label>
            <textarea
              id="description"
              rows={5}
              className="input-control"
              placeholder="Giờ giấc tự do, không chung chủ, có camera an ninh..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading}
            />
          </div>

          {/* Section 5: Images */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>5. Hình ảnh</h3>

          <div className="form-group">
            <input 
              type="file" 
              multiple 
              accept="image/*" 
              onChange={handleImageChange} 
              className="input-control" 
              disabled={loading}
              style={{ padding: '0.5rem' }}
            />
            
            {previewUrls.length > 0 && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
                {previewUrls.map((url, idx) => (
                  <div key={idx} style={{ position: 'relative', width: '100px', height: '100px' }}>
                    <img src={url} alt={`Preview ${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                    <button 
                      type="button"
                      onClick={() => removeImage(idx)}
                      disabled={loading}
                      style={{ position: 'absolute', top: '4px', right: '4px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '50%', width: '22px', height: '22px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px' }}
                    >
                      &times;
                    </button>
                    {idx === 0 && <span style={{ position: 'absolute', bottom: '0', left: '0', right: '0', background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: '10px', textAlign: 'center', padding: '2px 0', borderBottomLeftRadius: '8px', borderBottomRightRadius: '8px' }}>Ảnh bìa</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '2rem', padding: '1rem', fontSize: '1.1rem' }} disabled={loading}>
            <Save size={20} /> {loading ? 'Đang tải dữ liệu...' : 'Hoàn tất đăng tin'}
          </button>
        </form>
      </div>
    </div>
  );
};
