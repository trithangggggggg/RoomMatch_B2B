import { useRoomForm } from '../../hooks/useRoomForm';
import { RoomMediaPicker } from '../../components/RoomMediaPicker';
import { LandlordVerificationNotice } from '../../components/LandlordVerificationNotice';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import { Save, ArrowLeft, MapPin, Send } from 'lucide-react';
import api from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { MapPicker } from '../../components/MapPicker';
import { searchVietnamPlaces } from '../../utils/vietnamGeocoder';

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

  const handleAddressBlur = () => {
    if (address.trim().length >= 5) {
      geocodeAddress(address);
    }
  };

  const geocodeAddress = async (addr: string) => {
    setIsGeocodingAddress(true);
    try {
      const places = await searchVietnamPlaces(addr, undefined, 1);
      if (places.length > 0) {
        setLatitude(places[0].lat);
        setLongitude(places[0].lng);
        showToast(`Đã tìm thấy vị trí (${places[0].name}), bản đồ đã cập nhật!`, 'success');
      } else {
        showToast('Chưa tìm thấy vị trí khớp địa chỉ. Bạn có thể ghim trực tiếp trên bản đồ.', 'warning');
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

  const editor = useRoomForm();
  const [publish, setPublish] = useState(false);
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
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

    if (loading || (!editor.retry && !editor.validate(e.currentTarget))) return;

    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const shouldPublish = editor.retry ? publish : submitter?.getAttribute('value') === 'publish';
    setPublish(shouldPublish);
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

      const roomId = editor.retry?.roomId ?? (await api.post('/rooms', payload)).data.id;
      if (!await editor.upload(roomId, images)) return;
      if (shouldPublish) {
        try {
          await api.put(`/rooms/${roomId}/status?status=DISPLAYING`);
          showToast('Đã đăng phòng công khai.', 'success');
        } catch (err: any) {
          const detail = err.response?.data?.message || 'Chưa xác nhận được trạng thái đăng tin.';
          showToast(`Đã lưu phòng #${roomId}. ${detail} Kiểm tra trong Quản lý phòng trọ.`, 'warning');
        }
      } else {
        showToast('Đã lưu bản nháp. Phòng chưa hiển thị trên trang tìm kiếm.', 'success');
      }
      navigate('/landlord/rooms');
    } catch (err: any) {
      if (err.response?.data?.fieldErrors) editor.display(err.response.data.fieldErrors);
      else showToast(err.response?.data?.message || 'Đăng tin thất bại', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <LandlordVerificationNotice status={user?.ekycStatus} />

      <div className="portal-title-row" style={{ justifyContent: 'flex-start', gap: '1rem' }}>
        <button onClick={() => navigate('/landlord/rooms')} className="btn btn-outline btn-sm">
          <ArrowLeft size={16} /> Quay lại
        </button>
        <h2>Đăng tin phòng trọ mới</h2>
      </div>

      <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', boxShadow: 'var(--shadow-sm)' }}>
        <form {...editor.props} onSubmit={handleSubmit}>
          {editor.retry ? <div role="alert">
            <p>{editor.retry.message}</p>
            <button className="btn btn-outline" type="button" onClick={() => navigate('/landlord/rooms')}>Đến quản lý phòng</button>
          </div> : <>
          
          {/* Section 1: Basic Info */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', color: 'var(--text-heading)' }}>1. Thông tin cơ bản</h3>
          
          <div className="form-group">
            <label htmlFor="roomName">Tiêu đề / Tên phòng *</label>
            <input
              type="text"
              {...editor.field('roomName')} id="roomName"
              className="input-control"
              placeholder="Ví dụ: Phòng trọ cao cấp khép kín ngõ 155 Cầu Giấy"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              disabled={loading}
              required
            />
              {editor.error('roomName')}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label htmlFor="roomType">Loại phòng</label>
              <select {...editor.field('roomType')} id="roomType" className="input-control" value={roomType} onChange={(e) => setRoomType(e.target.value)} disabled={loading}>
                <option value="SINGLE">Phòng đơn</option>
                <option value="DOUBLE">Phòng đôi</option>
                <option value="STUDIO">Studio</option>
                <option value="APARTMENT">Chung cư mini</option>
                <option value="DORM">Ký túc xá/Sleepbox</option>
                <option value="HOUSE">Nhà nguyên căn</option>
              </select>
              {editor.error('roomType')}
            </div>
            
            <div className="form-group">
              <label htmlFor="area">Diện tích (m²) *</label>
              <input
                type="number"
                {...editor.field('area')} id="area"
                className="input-control"
                placeholder="Ví dụ: 25"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                disabled={loading}
                min="0" step="any"
                required
              />
              {editor.error('area')}
            </div>

            <div className="form-group">
              <label htmlFor="maxCapacity">Sức chứa (người)</label>
              <input
                type="number"
                {...editor.field('maxCapacity')} id="maxCapacity"
                className="input-control"
                placeholder="Tối đa"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                disabled={loading}
                min="1"
              />
              {editor.error('maxCapacity')}
            </div>

            <div className="form-group">
              <label htmlFor="floorNumber">Tầng số</label>
              <input
                type="number"
                {...editor.field('floorNumber')} id="floorNumber"
                className="input-control"
                placeholder="Tầng mấy"
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                disabled={loading}
              />
              {editor.error('floorNumber')}
            </div>

            <div className="form-group">
              <label htmlFor="roomNumber">Số phòng</label>
              <input
                type="text"
                {...editor.field('roomNumber')} id="roomNumber"
                className="input-control"
                placeholder="Ví dụ: P503, P102..."
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                disabled={loading}
              />
              {editor.error('roomNumber')}
            </div>
          </div>

          {/* Section 2: Location */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>2. Vị trí</h3>

          <div className="form-group">
            <label htmlFor="address">Địa chỉ cụ thể *</label>
            <div className="address-lookup-row" style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                {...editor.field('address')} id="address"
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
            {editor.error('address')}
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label tabIndex={-1} {...editor.field('latitude')}>Ghim vị trí trên bản đồ *</label>
            {editor.error('latitude')}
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
                {...editor.field('price')} id="price"
                className="input-control"
                placeholder="Ví dụ: 3000000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={loading}
                min="0" step="any"
                required
              />
              {editor.error('price')}
            </div>
            
            <div className="form-group">
              <label htmlFor="depositAmount">Tiền cọc (VNĐ)</label>
              <input
                type="number"
                {...editor.field('depositAmount')} id="depositAmount"
                className="input-control"
                placeholder="Ví dụ: 3000000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                disabled={loading}
                min="0" step="any"
              />
              {editor.error('depositAmount')}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem', backgroundColor: 'var(--bg-app)', padding: '1rem', borderRadius: '8px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="electricityPrice">Giá điện (VNĐ/kWh)</label>
              <input type="number" {...editor.field('electricityPrice')} id="electricityPrice" className="input-control" placeholder="3500" value={electricityPrice} onChange={(e) => setElectricityPrice(e.target.value)} disabled={loading} min="0" step="any" />
              {editor.error('electricityPrice')}
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="waterPrice">Giá nước (VNĐ/m³)</label>
              <input type="number" {...editor.field('waterPrice')} id="waterPrice" className="input-control" placeholder="25000" value={waterPrice} onChange={(e) => setWaterPrice(e.target.value)} disabled={loading} min="0" step="any" />
              {editor.error('waterPrice')}
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="internetPrice">Mạng/Tháng (VNĐ)</label>
              <input type="number" {...editor.field('internetPrice')} id="internetPrice" className="input-control" placeholder="100000" value={internetPrice} onChange={(e) => setInternetPrice(e.target.value)} disabled={loading} min="0" step="any" />
              {editor.error('internetPrice')}
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="cleaningFee">Phí dịch vụ/Tháng</label>
              <input type="number" {...editor.field('cleaningFee')} id="cleaningFee" className="input-control" placeholder="50000" value={cleaningFee} onChange={(e) => setCleaningFee(e.target.value)} disabled={loading} min="0" step="any" />
              {editor.error('cleaningFee')}
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="parkingFee">Gửi xe/Tháng</label>
              <input type="number" {...editor.field('parkingFee')} id="parkingFee" className="input-control" placeholder="100000" value={parkingFee} onChange={(e) => setParkingFee(e.target.value)} disabled={loading} min="0" step="any" />
              {editor.error('parkingFee')}
            </div>
          </div>

          {/* Section 4: Details */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>4. Tiện ích & Mô tả</h3>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label tabIndex={-1} {...editor.field('amenityIds')}>Tiện ích phòng trọ</label>
            {editor.error('amenityIds')}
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
            <small>Không ghi số điện thoại, liên kết Zalo, Facebook hoặc lời mời giao dịch ngoài Trozi.</small>
            <textarea
              {...editor.field('description')} id="description"
              rows={5}
              className="input-control"
              placeholder="Giờ giấc tự do, không chung chủ, có camera an ninh..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading}
            />
              {editor.error('description')}
          </div>

          {/* Section 5: Images */}
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem', marginTop: '2rem', color: 'var(--text-heading)' }}>5. Ảnh và video</h3>

          <RoomMediaPicker files={images} onChange={setImages} disabled={loading} />

          </>}
          <div className="listing-submit">
            <small>{editor.retry
              ? publish ? 'Phòng sẽ được đăng khi tải xong các tệp còn lại.' : 'Phòng sẽ được lưu dưới dạng bản nháp.'
              : 'Tin sẽ hiển thị ngay sau khi tải xong các tệp. Bạn có thể tạm ẩn tin trong Quản lý phòng trọ.'}</small>
            {!editor.retry && <button type="submit" value="draft" className="btn btn-outline" disabled={loading}>
              <Save size={16}/> Lưu nháp
            </button>}
            <button type="submit" value="publish" className="btn btn-primary" disabled={loading}>
              <Send size={16}/> {loading ? 'Đang lưu…' : editor.retry ? 'Thử lại tệp chưa tải' : 'Đăng công khai'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
