import { OtpForm } from '../../components/OtpForm';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, CircleHelp } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { Save, Key, User as UserIcon, Image as ImageIcon, BadgeCheck, Clock, AlertTriangle, UploadCloud, Mail, CheckCircle, Lock, Landmark } from 'lucide-react';
import api, { BACKEND_ORIGIN } from '../../apis/axiosClient';
import Swal from 'sweetalert2';
import { verifiedRequest, VerificationCancelled } from '../../components/actionOtp';
import './AdminSettings.css';
import { CompanyContactForm } from './CompanyContactForm';
import './help/HelpCenter.css';

const HelpCenter = React.lazy(() => import('./help/HelpCenter'));

export const Profile: React.FC = () => {
  const { user, performLogout, updateProfile, upgradeRole, downgradeRole, showToast, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const help = params.get('help');

  const isAdmin = user?.role === 'ADMIN';
  // Tabs state
  const [activeTab, setActiveTab] = useState<'info' | 'bank' | 'avatar' | 'password' | 'forgot-password' | 'ekyc' | 'company'>(isAdmin ? 'company' : 'info');

  // Trạng thái hồ sơ (Info)
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [hktt, setHktt] = useState(user?.hktt || '');
  const [idCardNumber, setIdCardNumber] = useState(user?.idCardNumber || '');
  const [idCardDate, setIdCardDate] = useState(user?.idCardDate || '');
  const [idCardPlace, setIdCardPlace] = useState(user?.idCardPlace || '');
  const [infoLoading, setInfoLoading] = useState(false);

  // Bank info (Landlord only)
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankLoading, setBankLoading] = useState(false);

  // Trạng thái mật khẩu (Password)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);

  // Trạng thái quên mật khẩu (Forgot Password)
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newOtpPassword, setNewOtpPassword] = useState('');
  const [confirmOtpPassword, setConfirmOtpPassword] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  // Trạng thái Avatar
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  // Trạng thái eKYC
  const [ekycStatus, setEkycStatus] = useState<string>(user?.ekycStatus || 'UNVERIFIED');
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [backImage, setBackImage] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);
  const [ekycLoading, setEkycLoading] = useState(false);

  useEffect(() => {
    // Refresh user profile details when component mounts to get latest eKYC status
    if (activeTab === 'ekyc') {
      fetchProfile();
    }
  }, [activeTab]);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/users/profile');
      setEkycStatus(res.data.ekycStatus || 'UNVERIFIED');
      if (res.data.fullName) setFullName(res.data.fullName);
      if (res.data.phoneNumber) setPhoneNumber(res.data.phoneNumber);
      if (res.data.dob) setDob(res.data.dob);
      if (res.data.hktt) setHktt(res.data.hktt);
      if (res.data.idCardNumber) setIdCardNumber(res.data.idCardNumber);
      if (res.data.idCardDate) setIdCardDate(res.data.idCardDate);
      if (res.data.idCardPlace) setIdCardPlace(res.data.idCardPlace);
      if (res.data.bankName) setBankName(res.data.bankName);
      if (res.data.bankAccountNumber) setBankAccountNumber(res.data.bankAccountNumber);
      if (res.data.bankAccountName) setBankAccountName(res.data.bankAccountName);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchProfile();
    }
  }, [user?.id]);

  // Handlers for Info
  const handleInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phoneNumber) {
      showToast('Vui lòng điền đầy đủ thông tin', 'warning');
      return;
    }

    setInfoLoading(true);
    try {
      if (user?.role === 'ADMIN') {
        await updateProfile(fullName, phoneNumber, user.avatar || null);
      } else {
        await updateProfile(fullName, phoneNumber, user?.avatar || null, dob, hktt, idCardNumber, idCardDate, idCardPlace);
      }
    } catch {
      // Handled in Context
    } finally {
      setInfoLoading(false);
    }
  };

  const [emailBusy, setEmailBusy] = useState(false);

  const handleEmailChange = async () => {
    const address = await Swal.fire<string>({
      title: 'Đổi email đăng nhập',
      text: 'Bạn cần xác minh email hiện tại và email mới.',
      input: 'email', inputLabel: 'Email mới', showCancelButton: true,
      confirmButtonText: 'Tiếp tục', cancelButtonText: 'Hủy',
      inputValidator: value => !value.trim() || value.trim().toLowerCase() === user?.email?.toLowerCase()
        ? 'Nhập email khác với email hiện tại.' : undefined,
    });
    if (!address.isConfirmed) return;
    const proof = await Swal.fire<string>({
      title: 'Xác nhận đổi email',
      text: 'Email mới: ' + address.value,
      input: 'password', inputLabel: 'Mật khẩu hiện tại', showCancelButton: true,
      confirmButtonText: 'Gửi mã', cancelButtonText: 'Hủy',
      inputValidator: value => !value ? 'Nhập mật khẩu hiện tại.' : undefined,
    });
    if (!proof.isConfirmed) return;
    setEmailBusy(true);
    try {
      await verifiedRequest('put', '/users/change-email', {
        email: address.value?.trim(), currentPassword: proof.value,
      }, 'Xác minh email hiện tại');
      showToast('Đã đổi email. Vui lòng đăng nhập lại.', 'success');
      performLogout();
      navigate('/login', { replace: true });
    } catch (err: any) {
      if (!(err instanceof VerificationCancelled)) showToast(err.response?.data?.message || 'Không thể đổi email.', 'error');
    } finally {
      setEmailBusy(false);
    }
  };

  // Handlers for Bank Info
  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName || !bankAccountNumber || !bankAccountName) {
      showToast('Vui lòng điền đầy đủ thông tin tài khoản ngân hàng', 'warning');
      return;
    }

    setBankLoading(true);
    try {
      const res = await verifiedRequest('put', '/users/profile/bank', {
        bankName, bankAccountNumber, bankAccountName,
      }, 'Xác nhận tài khoản nhận tiền');
      setUser(res.data);
      localStorage.setItem('user', JSON.stringify(res.data));
      showToast('Đã lưu tài khoản ngân hàng.', 'success');
    } catch (err: any) {
      if (!(err instanceof VerificationCancelled)) showToast(err.response?.data?.message || 'Không thể cập nhật ngân hàng.', 'error');
    } finally {
      setBankLoading(false);
    }
  };

  // Handlers for Avatar
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAvatarFile(e.target.files[0]);
      setAvatarPreview(URL.createObjectURL(e.target.files[0]));
    }
  };

  const handleAvatarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!avatarFile) {
      showToast('Vui lòng chọn ảnh đại diện mới.', 'warning');
      return;
    }

    setAvatarLoading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', avatarFile);

      const res = await api.post('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const updatedUser = res.data;
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      showToast('Cập nhật ảnh đại diện thành công!', 'success');
      setAvatarFile(null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Có lỗi xảy ra khi tải ảnh lên.', 'error');
    } finally {
      setAvatarLoading(false);
    }
  };

  // Handlers for Password
  const handlePwdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      showToast('Vui lòng điền đầy đủ thông tin mật khẩu', 'warning');
      return;
    }

    if (newPassword.length < 8) {
      showToast('Mật khẩu mới phải tối thiểu 8 ký tự', 'warning');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp', 'error');
      return;
    }

    setPwdLoading(true);
    try {
      await verifiedRequest('put', '/users/change-password', { currentPassword, newPassword }, 'Xác nhận đổi mật khẩu');
      showToast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.', 'success');
      performLogout();
      navigate('/login', { replace: true });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      if (!(err instanceof VerificationCancelled)) showToast(err.response?.data?.message || 'Đổi mật khẩu thất bại', 'error');
    } finally {
      setPwdLoading(false);
    }
  };

  // Handlers for Forgot Password
  const handleSendOtp = async () => {
    setOtpLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: user?.email });
      setOtpSent(true);
      showToast('Hãy kiểm tra email và thư rác để lấy mã.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể gửi mã xác nhận', 'error');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6 || !newOtpPassword || !confirmOtpPassword) {
      showToast('Vui lòng điền đầy đủ thông tin', 'warning');
      return;
    }
    if (newOtpPassword.length < 8) {
      showToast('Mật khẩu mới phải tối thiểu 8 ký tự', 'warning');
      return;
    }
    if (newOtpPassword !== confirmOtpPassword) {
      showToast('Xác nhận mật khẩu mới không khớp', 'error');
      return;
    }

    setOtpLoading(true);
    try {
      await api.post('/auth/verify-otp', {
        email: user?.email,
        otpCode,
        newPassword: newOtpPassword
      });
      showToast('Khôi phục mật khẩu qua OTP thành công!', 'success');
      setOtpSent(false);
      setOtpCode('');
      setNewOtpPassword('');
      setConfirmOtpPassword('');
      setActiveTab('password'); // switch back to standard password tab
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Khôi phục mật khẩu thất bại', 'error');
    } finally {
      setOtpLoading(false);
    }
  };

  // Handlers for eKYC
  const handleFrontChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFrontImage(e.target.files[0]);
      setFrontPreview(URL.createObjectURL(e.target.files[0]));
    }
  };

  const handleBackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setBackImage(e.target.files[0]);
      setBackPreview(URL.createObjectURL(e.target.files[0]));
    }
  };

  const handleEkycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const card = idCardNumber.replace(/[\s.-]/g, '');
    if (!/^\d{9}(\d{3})?$/.test(card)) {
      showToast('Vui lòng nhập CMND 9 số hoặc CCCD 12 số.', 'warning');
      return;
    }
    if (!frontImage || !backImage) {
      showToast('Vui lòng chọn đầy đủ 2 mặt của Căn cước công dân.', 'warning');
      return;
    }

    setEkycLoading(true);
    try {
      const formData = new FormData();
      formData.append('idCardFront', frontImage);
      formData.append('idCardBack', backImage);
      formData.append('idCardNumber', card);

      const res = await api.post('/users/ekyc/submit', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      showToast(res.data.message, 'success');
      setEkycStatus('PENDING');
      
      // Update global user state for eKYC
      if (user) {
        const updatedUser = { ...user, ekycStatus: 'PENDING' };
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
      }

    } catch (err: any) {
      showToast(err.response?.data?.message || 'Có lỗi xảy ra khi tải ảnh lên.', 'error');
    } finally {
      setEkycLoading(false);
    }
  };

  if (user && (help === 'faq' || help === 'policy')) {
    return <React.Suspense fallback={<p role="status">Đang mở tài liệu…</p>}>
      <HelpCenter mode={help} role={user.role}/>
    </React.Suspense>;
  }

  return (
    <div className={isAdmin ? "admin-settings" : "profile-container"}>
      <div className="portal-title-row">
        {isAdmin ? <header><h2>Cài đặt</h2><p>Quản lý hồ sơ, bảo mật tài khoản và thông tin vận hành của công ty.</p></header> : <h2>Cài đặt</h2>}
      </div>

      <nav className="help-entry" aria-label="Trợ giúp và chính sách">
        <Link to="?help=faq"><CircleHelp size={18} aria-hidden/>Câu hỏi thường gặp</Link>
        <Link to="?help=policy"><BookOpen size={18} aria-hidden/>Chính sách sàn</Link>
        {isAdmin && <Link className="hc-manage-link" to="?help=faq&manage=1">Quản lý nội dung</Link>}
      </nav>

      <div className={isAdmin ? "admin-settings-body" : "profile-columns"}>
        
        {isAdmin ? (
          <nav className="admin-settings-nav" aria-label="Danh mục cài đặt">
            <button aria-pressed={['info', 'avatar', 'ekyc'].includes(activeTab)} onClick={() => setActiveTab('info')}>Thông tin cá nhân</button>
            <button aria-pressed={['password', 'forgot-password'].includes(activeTab)} onClick={() => setActiveTab('password')}>Bảo mật tài khoản</button>
            <button aria-pressed={activeTab === 'company'} onClick={() => setActiveTab('company')}>Thông tin công ty &amp; vận hành</button>
          </nav>
        ) : (
        <div className="profile-navigation" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <button 
              className={`portal-menu-link ${activeTab === 'info' ? 'active' : ''}`}
              onClick={() => setActiveTab('info')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
            >
              <UserIcon size={18} /> Chỉnh sửa thông tin
            </button>
            
            {user?.role === 'LANDLORD' && (
              <button 
                className={`portal-menu-link ${activeTab === 'bank' ? 'active' : ''}`}
                onClick={() => setActiveTab('bank')}
                style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
              >
                <Landmark size={18} /> Tài khoản Ngân hàng
              </button>
            )}

            <button 
              className={`portal-menu-link ${activeTab === 'avatar' ? 'active' : ''}`}
              onClick={() => setActiveTab('avatar')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
            >
              <ImageIcon size={18} /> Đổi ảnh đại diện
            </button>
            <button 
              className={`portal-menu-link ${activeTab === 'password' ? 'active' : ''}`}
              onClick={() => setActiveTab('password')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
            >
              <Key size={18} /> Đổi mật khẩu
            </button>
            <button 
              className={`portal-menu-link ${activeTab === 'forgot-password' ? 'active' : ''}`}
              onClick={() => setActiveTab('forgot-password')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
            >
              <Lock size={18} /> Quên mật khẩu (OTP)
            </button>
            <button 
              className={`portal-menu-link ${activeTab === 'ekyc' ? 'active' : ''}`}
              onClick={() => setActiveTab('ekyc')}
              style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
            >
              <BadgeCheck size={18} /> Xác minh (eKYC)
            </button>
          </div>

          {user?.role === 'TENANT' && (
            <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-light)', textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Bạn muốn đăng tin cho thuê phòng?
              </p>
              <button 
                className="btn btn-primary" 
                style={{ width: '100%', fontSize: '0.85rem', padding: '0.6rem' }}
                onClick={async () => {
                  const result = await Swal.fire({
                    title: 'Xác nhận Nâng cấp',
                    text: 'Bạn có chắc chắn muốn đăng ký nâng cấp thành tài khoản Chủ cho thuê phòng trọ không?',
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Đồng ý nâng cấp',
                    cancelButtonText: 'Hủy'
                  });
                  if (result.isConfirmed) {
                    try {
                      await upgradeRole();
                      navigate('/landlord/profile', { replace: true });
                      setActiveTab('ekyc');
                      Swal.fire({
                        title: '🎉 Nâng cấp Chủ cho thuê Thành công!',
                        html: `
                          <div style="text-align: left; font-size: 0.95rem; line-height: 1.6; color: var(--text-main);">
                            <p style="font-weight: 600; color: var(--primary); margin-bottom: 0.75rem;">
                              Chào mừng bạn đến với quy trình trở thành Chủ cho thuê chuyên nghiệp!
                            </p>
                            <p>Để đảm bảo tính pháp lý và quyền lợi tài chính, bạn vui lòng hoàn tất các bước khai báo sau:</p>
                            
                            <div style="background-color: var(--bg-hover); padding: 1rem; border-radius: 8px; margin: 1rem 0; border: 1px solid var(--border-color);">
                              <div style="margin-bottom: 0.75rem; display: flex; align-items: flex-start; gap: 0.5rem;">
                                <span style="background: var(--primary); color: #fff; border-radius: 50%; width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: bold; flex-shrink: 0;">1</span>
                                <div>
                                  <strong>Khai báo thông tin định danh & eKYC (CCCD):</strong>
                                  <div style="font-size: 0.85rem; color: var(--text-muted);">Tải lên ảnh 2 mặt CCCD và điền đầy đủ thông tin pháp lý để Admin đối soát.</div>
                                </div>
                              </div>

                              <div style="margin-bottom: 0.75rem; display: flex; align-items: flex-start; gap: 0.5rem;">
                                <span style="background: var(--primary); color: #fff; border-radius: 50%; width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: bold; flex-shrink: 0;">2</span>
                                <div>
                                  <strong>Khai báo Tài khoản Ngân hàng:</strong>
                                  <div style="font-size: 0.85rem; color: var(--text-muted);">Khai báo Tên ngân hàng & Số tài khoản để nhận tiền nhà / tiền cọc minh bạch.</div>
                                </div>
                              </div>

                              <div style="display: flex; align-items: flex-start; gap: 0.5rem;">
                                <span style="background: var(--primary); color: #fff; border-radius: 50%; width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: bold; flex-shrink: 0;">3</span>
                                <div>
                                  <strong>Admin Duyệt Hồ Sơ & Cấp Quyền Đăng Bài:</strong>
                                  <div style="font-size: 0.85rem; color: var(--text-muted);">Ngay khi Admin xác nhận thông tin CCCD hợp lệ, bạn sẽ được đăng bài cho thuê và ký hợp đồng điện tử.</div>
                                </div>
                              </div>
                            </div>

                            <div style="background-color: var(--primary-light); padding: 0.75rem 0.9rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem;">
                              Sàn thu phí <strong>một lần trên tiền phòng kỳ đầu</strong> khi khách ký hợp đồng. Mức phí theo kỳ hạn được hiển thị khi tạo dự thảo. Từ tháng thứ hai, khách thanh toán trực tiếp cho chủ trọ và Sàn miễn phí dịch vụ.
                            </div>

                            <p style="font-size: 0.85rem; color: var(--text-muted);">Bắt đầu bằng việc gửi ảnh CCCD xác minh (eKYC) ngay bên dưới.</p>
                          </div>
                        `,
                        icon: 'success',
                        confirmButtonText: 'Khai báo eKYC ngay 🚀',
                        confirmButtonColor: 'var(--primary)'
                      }).then(() => {
                        navigate('/landlord/profile', { replace: true });
                        setActiveTab('ekyc');
                      });
                    } catch {}
                  }
                }}
              >
                Nâng cấp Chủ trọ
              </button>
            </div>
          )}

          {user?.role === 'LANDLORD' && (
            <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-light)', textAlign: 'center' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Bấm nhầm nâng cấp?
              </p>
              <button 
                className="btn btn-outline" 
                style={{ width: '100%', fontSize: '0.85rem', padding: '0.6rem', color: 'var(--error-color)', borderColor: 'var(--error-color)' }}
                onClick={async () => {
                  const result = await Swal.fire({
                    title: 'Xác nhận',
                    text: 'Bạn có chắc chắn muốn hủy cấp quyền Chủ trọ và quay về Người thuê trọ không?',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Đồng ý',
                    cancelButtonText: 'Hủy'
                  });
                  if (result.isConfirmed) {
                    try {
                      await downgradeRole();
                      navigate('/tenant/profile', { replace: true });
                      setActiveTab('info');
                    } catch {}
                  }
                }}
              >
                Trở lại Người thuê
              </button>
            </div>
          )}
        </div>

        )}

        {/* Content Area */}
        <div className="profile-panel" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '2rem', boxShadow: 'var(--shadow-sm)' }}>
          
          {isAdmin && activeTab === 'company' && <CompanyContactForm />}
          {isAdmin && activeTab !== 'company' && (
            <nav className="admin-settings-subnav" aria-label="Tùy chọn tài khoản">
              {(['password', 'forgot-password'].includes(activeTab)
                ? ([['password', 'Đổi mật khẩu'], ['forgot-password', 'Khôi phục qua OTP']] as const)
                : ([['info', 'Thông tin tài khoản'], ['avatar', 'Ảnh đại diện'], ['ekyc', 'Xác minh danh tính']] as const)
              ).map(([tab, label]) => (
                <button key={tab} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>{label}</button>
              ))}
            </nav>
          )}
          {/* INFO TAB */}
          {activeTab === 'info' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UserIcon size={20} color="var(--primary)" /> Thông tin tài khoản
              </h3>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--border-light)' }}>
                {user?.avatar && !avatarError ? (
                  <img 
                    key={user.avatar}
                    src={user.avatar.startsWith('http://') ? user.avatar.replace('http://', 'https://') : (user.avatar.startsWith('http') ? user.avatar : `${BACKEND_ORIGIN}${user.avatar}`)} 
                    alt={user.fullName} 
                    style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover' }} 
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 800 }}>
                    {user?.fullName?.substring(0, 1).toUpperCase() || 'U'}
                  </div>
                )}
                <div>
                  <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem' }}>{user?.fullName}</h4>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>Vai trò: <strong style={{ color: 'var(--primary)' }}>{user?.role === 'ADMIN' ? 'Quản trị viên' : user?.role === 'LANDLORD' ? 'Chủ cho thuê' : 'Người thuê trọ'}</strong></p>
                </div>
              </div>

              <form onSubmit={handleInfoSubmit}>
                <div className="form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label>Email đăng nhập</label>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleEmailChange} disabled={emailBusy}>
                      Đổi email
                    </button>
                  </div>
                  <input
                    type="email"
                    className="input-control"
                    style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)' }}
                    value={user?.email || ''}
                    readOnly
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="fullName">Họ và tên</label>
                  <input
                    type="text"
                    id="fullName"
                    className="input-control"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={infoLoading}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="phoneNumber">Số điện thoại</label>
                  <input
                    type="text"
                    id="phoneNumber"
                    className="input-control"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={infoLoading}
                    required
                  />
                </div>

                {user?.role !== 'ADMIN' && (
                <div style={{ padding: '1.5rem', backgroundColor: 'var(--bg-app)', borderRadius: '8px', border: '1px solid var(--border-light)', marginBottom: '1.5rem' }}>
                  <h4 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1rem' }}>
                    <BadgeCheck size={18} color="var(--primary)" /> Thông tin định danh (Dùng cho Hợp đồng)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label htmlFor="dob">Ngày sinh</label>
                      <input
                        type="date"
                        id="dob"
                        className="input-control"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        disabled={infoLoading}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="idCardNumber">Số CCCD / CMND</label>
                      <input
                        type="text"
                        id="idCardNumber"
                        className="input-control"
                        value={idCardNumber}
                        onChange={(e) => setIdCardNumber(e.target.value)}
                        disabled={infoLoading || ekycStatus === 'PENDING' || (ekycStatus === 'VERIFIED' && !!user?.idCardNumber)}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="idCardDate">Ngày cấp CCCD</label>
                      <input
                        type="date"
                        id="idCardDate"
                        className="input-control"
                        value={idCardDate}
                        onChange={(e) => setIdCardDate(e.target.value)}
                        disabled={infoLoading}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="idCardPlace">Nơi cấp CCCD</label>
                      <input
                        type="text"
                        id="idCardPlace"
                        className="input-control"
                        value={idCardPlace}
                        onChange={(e) => setIdCardPlace(e.target.value)}
                        disabled={infoLoading}
                      />
                    </div>
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="hktt">Hộ khẩu thường trú</label>
                      <input
                        type="text"
                        id="hktt"
                        className="input-control"
                        value={hktt}
                        onChange={(e) => setHktt(e.target.value)}
                        disabled={infoLoading}
                      />
                    </div>
                  </div>
                </div>

                )}

                <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }} disabled={infoLoading}>
                  <Save size={18} /> {infoLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </form>
            </div>
          )}

          {/* BANK TAB */}
          {activeTab === 'bank' && user?.role === 'LANDLORD' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Landmark size={20} color="var(--primary)" /> Thông tin tài khoản ngân hàng
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                Thông tin này sẽ được sử dụng để hiển thị cho người thuê trọ thanh toán tiền cọc phòng và thanh toán hóa đơn tiền nhà hàng tháng.
              </p>

              <form onSubmit={handleBankSubmit}>
                <div className="form-group">
                  <label>Ngân hàng nhận tiền thanh toán</label>
                  <select
                    className="input-control"
                    style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    required
                  >
                    <option value="">-- Chọn ngân hàng --</option>
                    <option value="mb">MBBank (Ngân hàng Quân đội)</option>
                    <option value="vcb">Vietcombank (Ngân hàng Ngoại thương)</option>
                    <option value="tcb">Techcombank (Ngân hàng Kỹ thương)</option>
                    <option value="acb">ACB (Ngân hàng Á Châu)</option>
                    <option value="bidv">BIDV (Ngân hàng Đầu tư và Phát triển)</option>
                    <option value="vietinbank">VietinBank (Ngân hàng Công thương)</option>
                    <option value="tpb">TPBank (Ngân hàng Tiên Phong)</option>
                    <option value="vpbank">VPBank (Ngân hàng Thịnh Vượng)</option>
                    <option value="sacombank">Sacombank (Ngân hàng Sài Gòn Thương Tín)</option>
                    <option value="vib">VIB (Ngân hàng Quốc tế)</option>
                    <option value="shb">SHB (Ngân hàng Sài Gòn - Hà Nội)</option>
                    <option value="hdb">HDBank (Ngân hàng Phát triển TP.HCM)</option>
                    <option value="ocb">OCB (Ngân hàng Phương Đông)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Số tài khoản ngân hàng</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="VD: 1234567890"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Tên chủ tài khoản (Viết hoa không dấu)</label>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="VD: NGUYEN TRI THANG"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value.toUpperCase())}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }} disabled={bankLoading}>
                  <Save size={18} /> {bankLoading ? 'Đang lưu...' : 'Lưu thông tin ngân hàng'}
                </button>
              </form>
            </div>
          )}

          {/* AVATAR TAB */}
          {activeTab === 'avatar' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ImageIcon size={20} color="var(--primary)" /> Thay ảnh đại diện
              </h3>
              
              <form onSubmit={handleAvatarSubmit}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                  <div style={{ width: '150px', height: '150px', borderRadius: '50%', border: '2px dashed var(--border-color)', margin: '0 auto 1.5rem', overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', backgroundColor: 'var(--bg-app)' }} onClick={() => document.getElementById('avatarUpload')?.click()}>
                    {avatarPreview || user?.avatar ? (
                      <img src={avatarPreview || user?.avatar || ''} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <UploadCloud size={32} />
                        <span style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>Tải ảnh lên</span>
                      </div>
                    )}
                  </div>
                  <input id="avatarUpload" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Vui lòng chọn ảnh định dạng JPG, PNG hoặc GIF.</p>
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', maxWidth: '300px', display: 'block', margin: '0 auto' }} disabled={avatarLoading || !avatarFile}>
                  <Save size={18} /> {avatarLoading ? 'Đang tải lên...' : 'Lưu ảnh đại diện'}
                </button>
              </form>
            </div>
          )}

          {/* PASSWORD TAB */}
          {activeTab === 'password' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Key size={20} color="var(--primary)" /> Đổi mật khẩu
              </h3>
              
              <form onSubmit={handlePwdSubmit}>
                <div className="form-group">
                  <label htmlFor="currentPassword">Mật khẩu hiện tại</label>
                  <input
                    type="password"
                    id="currentPassword"
                    className="input-control"
                    placeholder="Nhập mật khẩu đang dùng"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={pwdLoading}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="newPassword">Mật khẩu mới</label>
                  <input
                    type="password"
                    id="newPassword"
                    className="input-control"
                    placeholder="Tối thiểu 8 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={pwdLoading}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="confirmNewPassword">Xác nhận mật khẩu mới</label>
                  <input
                    type="password"
                    id="confirmNewPassword"
                    className="input-control"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={pwdLoading}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-secondary" style={{ marginTop: '1rem' }} disabled={pwdLoading}>
                  <Key size={18} /> {pwdLoading ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                </button>
              </form>
            </div>
          )}

          {/* FORGOT PASSWORD (OTP) TAB */}
          {activeTab === 'forgot-password' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Lock size={20} color="var(--warning-color, #f59e0b)" /> Khôi phục bằng OTP
              </h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                Nếu bạn quên mật khẩu hiện tại, bạn có thể yêu cầu gửi mã xác nhận OTP về email <strong>{user?.email}</strong> để tạo mật khẩu mới.
              </p>

              {!otpSent ? (
                <div style={{ textAlign: 'center', padding: '2rem', backgroundColor: 'var(--bg-app)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
                  <Mail size={48} color="var(--text-muted)" style={{ marginBottom: '1rem' }} />
                  <p style={{ marginBottom: '1.5rem' }}>Nhấn nút bên dưới để nhận mã OTP về email của bạn.</p>
                  <button type="button" onClick={handleSendOtp} className="btn btn-primary" disabled={otpLoading}>
                    {otpLoading ? 'Đang gửi...' : 'Gửi mã xác thực OTP'}
                  </button>
                </div>
              ) : (
                <form noValidate onSubmit={handleResetPassword}>
                  <OtpForm email={user?.email} value={otpCode} onChange={setOtpCode} busy={otpLoading}
                    onResend={async () => { await api.post('/auth/forgot-password', { email: user?.email }); }}/>
                  <div className="form-group">
                    <label htmlFor="newOtpPassword">Mật khẩu mới</label>
                    <input
                      type="password"
                      id="newOtpPassword"
                      className="input-control"
                      placeholder="Tối thiểu 8 ký tự"
                      value={newOtpPassword}
                      onChange={(e) => setNewOtpPassword(e.target.value)}
                      disabled={otpLoading}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="confirmOtpPassword">Xác nhận mật khẩu mới</label>
                    <input
                      type="password"
                      id="confirmOtpPassword"
                      className="input-control"
                      placeholder="Nhập lại mật khẩu mới"
                      value={confirmOtpPassword}
                      onChange={(e) => setConfirmOtpPassword(e.target.value)}
                      disabled={otpLoading}
                      required
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
                    <button type="button" className="btn btn-outline" onClick={() => { setOtpSent(false); setOtpCode(""); setNewOtpPassword(""); setConfirmOtpPassword(""); }} disabled={otpLoading}>
                      Gửi lại mã
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={otpLoading}>
                      <CheckCircle size={18} /> {otpLoading ? 'Đang xác nhận...' : 'Xác nhận khôi phục'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* EKYC TAB */}
          {activeTab === 'ekyc' && (
            <div>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BadgeCheck size={20} color="var(--primary)" /> Xác minh danh tính (eKYC)
              </h3>
              
              {ekycStatus === 'VERIFIED' && (
                <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                  <BadgeCheck size={64} color="var(--primary-color, #10b981)" style={{ margin: '0 auto 1rem' }} />
                  <h3 style={{ color: 'var(--primary-color, #10b981)' }}>Xác minh thành công!</h3>
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Tài khoản của bạn đã được gắn "Tích xanh" uy tín.</p>
                </div>
              )}

              {ekycStatus === 'PENDING' && (
                <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                  <Clock size={64} color="var(--warning-color, #f59e0b)" style={{ margin: '0 auto 1rem' }} />
                  <h3 style={{ color: 'var(--warning-color, #f59e0b)' }}>Đang chờ phê duyệt</h3>
                  <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>Yêu cầu xác minh của bạn đã được gửi và đang được xử lý.</p>
                </div>
              )}

              {(ekycStatus === 'UNVERIFIED' || ekycStatus === 'REJECTED') && (
                <form onSubmit={handleEkycSubmit}>
                  <div className="form-group">
                    <label htmlFor="ekyc-card">Số CCCD / CMND trên ảnh</label>
                    <input className="input-control" id="ekyc-card" value={idCardNumber} inputMode="numeric"
                      required maxLength={20} autoComplete="off" onChange={e => setIdCardNumber(e.target.value)} />
                  </div>
                  {ekycStatus === 'REJECTED' && (
                    <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <AlertTriangle color="var(--error-color, #ef4444)" size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <h4 style={{ color: 'var(--error-color, #ef4444)', margin: '0 0 0.25rem 0' }}>Yêu cầu xác minh bị từ chối</h4>
                        <p style={{ margin: 0, fontSize: '0.9rem' }}>Vui lòng chụp lại ảnh CCCD rõ nét và gửi lại.</p>
                      </div>
                    </div>
                  )}

                  <p style={{ marginBottom: '1.5rem', color: 'var(--text-muted)' }}>Cung cấp ảnh chụp 2 mặt Căn cước công dân để hệ thống cấp Tích xanh bảo chứng cho tài khoản của bạn.</p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                    <div className="form-group">
                      <label>Mặt trước CCCD *</label>
                      <div style={{ position: 'relative', width: '100%', aspectRatio: '1.58/1', border: '2px dashed var(--border-color)', borderRadius: '12px', overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-app)' }} onClick={() => document.getElementById('frontUpload')?.click()}>
                        {frontPreview ? (
                          <img src={frontPreview} alt="Mặt trước" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <>
                            <UploadCloud size={32} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Tải ảnh lên</span>
                          </>
                        )}
                      </div>
                      <input id="frontUpload" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFrontChange} />
                    </div>

                    <div className="form-group">
                      <label>Mặt sau CCCD *</label>
                      <div style={{ position: 'relative', width: '100%', aspectRatio: '1.58/1', border: '2px dashed var(--border-color)', borderRadius: '12px', overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-app)' }} onClick={() => document.getElementById('backUpload')?.click()}>
                        {backPreview ? (
                          <img src={backPreview} alt="Mặt sau" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <>
                            <UploadCloud size={32} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Tải ảnh lên</span>
                          </>
                        )}
                      </div>
                      <input id="backUpload" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBackChange} />
                    </div>
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ marginTop: '2rem' }} disabled={ekycLoading}>
                    {ekycLoading ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu xác minh'}
                  </button>
                </form>
              )}
            </div>
          )}
          
        </div>
      </div>
    </div>
  );
};
