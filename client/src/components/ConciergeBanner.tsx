import React, { useState } from 'react';
import { CheckCircle2, MessageSquareHeart, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import './ConciergeBanner.css';

import api from '../apis/axiosClient';
import { useHomepageConfig, DEFAULT_HOMEPAGE_CONFIG } from '../apis/homepageConfig';
import { useMutation } from '@tanstack/react-query';

function useSubmitLead() {
  const { showToast } = useAuth();
  return useMutation({
    mutationFn: (input: Record<string, string>) => api.post('/public/concierge-requests', input),
    onError: () => showToast('Chưa gửi được yêu cầu. Hãy kiểm tra thông tin và thử lại.', 'error'),
  });
}

export const RoomsNotFoundBanner: React.FC<{ currentSearch?: string }> = ({ currentSearch }) => {
  const { user, showToast } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.fullName || '');
  const [contact, setContact] = useState(user?.phoneNumber || '');
  const [area, setArea] = useState(currentSearch || '');
  const [budget, setBudget] = useState('');
  const [note, setNote] = useState('');

  const lead = useSubmitLead();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      showToast('Vui lòng nhập SĐT hoặc Zalo để chúng tôi liên hệ lại.', 'warning');
      return;
    }
    if (lead.isPending) return;
    lead.mutate({
      type: 'FIND_ROOM',
      requesterName: name.trim() || 'Khách tìm phòng',
      contactInfo: contact.trim(),
      locationOrLink: area.trim() || 'Hà Nội',
      budget: budget.trim(),
      note: note.trim(),
    }, { onSuccess: () => {
    showToast('Đã ghi nhận nhu cầu! Đội ngũ RoomMatch sẽ nhắn gửi phòng phù hợp cho bạn sớm nhất.', 'success');
    setOpen(false);
    setNote('');
    }});
  };

  return (
    <>
      <section className="rooms-concierge-banner" aria-label="Hỗ trợ tìm phòng theo yêu cầu">
        <div className="rooms-concierge-copy">
          <div className="rooms-concierge-icon" aria-hidden="true">
            <MessageSquareHeart size={22} />
          </div>
          <div>
            <h3>Bạn vẫn chưa tìm được phòng ưng ý?</h3>
            <p>
              Hãy nhắn cho chúng tôi khu vực, tầm giá và tiêu chí mong muốn — đội ngũ RoomMatch sẽ
              tìm & gửi riêng danh sách phòng phù hợp nhất cho bạn hoàn toàn miễn phí.
            </p>
          </div>
        </div>
        <div className="rooms-concierge-actions">
          <button type="button" className="btn btn-primary" onClick={() => { setArea(currentSearch || ''); setOpen(true); }}>
            <Send size={15} /> Nhắn cho chúng tôi
          </button>
        </div>
      </section>

      {open && (
        <div className="concierge-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="concierge-modal" role="dialog" aria-modal="true" aria-label="Gửi nhu cầu tìm phòng" onClick={e => e.stopPropagation()}>
            <div className="concierge-modal-header">
              <div>
                <h3>Nhắn nhu cầu tìm phòng</h3>
                <p>Chúng tôi sẽ lọc phòng đúng tiêu chí và liên hệ lại qua SĐT / Zalo.</p>
              </div>
              <button type="button" className="concierge-close-btn" aria-label="Đóng" onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form className="concierge-form" onSubmit={handleSubmit}>
              <div className="concierge-grid-2">
                <label className="concierge-field">
                  Họ tên
                  <input type="text" placeholder="VD: Minh Anh" maxLength={120} value={name} onChange={e => setName(e.target.value)} />
                </label>
                <label className="concierge-field">
                  SĐT / Zalo *
                  <input type="tel" required placeholder="09xx xxx xxx" maxLength={80} value={contact} onChange={e => setContact(e.target.value)} />
                </label>
              </div>
              <div className="concierge-grid-2">
                <label className="concierge-field">
                  Khu vực mong muốn
                  <input type="text" placeholder="VD: Cầu Giấy, Đống Đa..." maxLength={2048} value={area} onChange={e => setArea(e.target.value)} />
                </label>
                <label className="concierge-field">
                  Tầm giá
                  <input type="text" placeholder="VD: 3 – 4.5 triệu" maxLength={120} value={budget} onChange={e => setBudget(e.target.value)} />
                </label>
              </div>
              <label className="concierge-field">
                Yêu cầu thêm
                <textarea
                  placeholder="VD: Có ban công, nuôi mèo, gần ĐH Bách Khoa, dọn vào đầu tháng..."
                  maxLength={4000} value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </label>
              <button disabled={lead.isPending} aria-busy={lead.isPending} type="submit" className="btn btn-primary">
                <Send size={15} /> {lead.isPending ? 'Đang gửi…' : 'Gửi nhu cầu ngay'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export const RoomVerificationSection: React.FC = () => {
  const { user, showToast } = useAuth();
  const [name, setName] = useState(user?.fullName || '');
  const [contact, setContact] = useState(user?.phoneNumber || '');
  const [roomInfo, setRoomInfo] = useState('');
  const [note, setNote] = useState('');
  const { data: { verifyService: service } = DEFAULT_HOMEPAGE_CONFIG } = useHomepageConfig();
  const [submitted, setSubmitted] = useState(false);

  const lead = useSubmitLead();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || !roomInfo.trim()) {
      showToast('Vui lòng nhập SĐT/Zalo và địa chỉ hoặc link phòng cần kiểm chứng.', 'warning');
      return;
    }
    if (lead.isPending) return;
    lead.mutate({
      type: 'VERIFY_ROOM',
      requesterName: name.trim() || 'Khách cần kiểm chứng',
      contactInfo: contact.trim(),
      locationOrLink: roomInfo.trim(),
      note: note.trim(),
    }, { onSuccess: () => {
    setSubmitted(true);
    showToast('Đã tiếp nhận yêu cầu kiểm chứng phòng! RoomMatch sẽ liên hệ xác nhận lịch kiểm tra.', 'success');
    }});
  };

  if (!service.enabled) return null;
  return (
    <section className="verify-service-band" id="kiem-chung-phong" aria-label="Dịch vụ kiểm chứng phòng hộ">
      <div className="verify-service-info">
        <span className="verify-service-badge">
          <Sparkles size={14} /> {service.badge}
        </span>
        <h2>{service.title}</h2>
        <p>{service.detail}</p>
        <ul className="verify-service-perks">
          {service.items.map((item,i) => <li key={i}><ShieldCheck size={18} />{item}</li>)}
        </ul>
      </div>

      <div className="verify-service-card">
        {submitted ? (
          <div className="verify-success-box">
            <CheckCircle2 size={40} />
            <strong>Đã nhận yêu cầu kiểm chứng!</strong>
            <p>
              Đội ngũ RoomMatch sẽ liên hệ qua <b>{contact}</b> để xác nhận địa chỉ và tiến hành kiểm tra giúp bạn.
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => { setSubmitted(false); setRoomInfo(''); setNote(''); }}
            >
              Gửi thêm phòng khác
            </button>
          </div>
        ) : (
          <>
            <h3>{service.formTitle}</h3>
            <form className="concierge-form" onSubmit={handleSubmit}>
              <div className="concierge-grid-2">
                <label className="concierge-field">
                  Họ tên của bạn
                  <input type="text" placeholder="VD: Gia Huy" maxLength={120} value={name} onChange={e => setName(e.target.value)} />
                </label>
                <label className="concierge-field">
                  SĐT / Zalo *
                  <input type="tel" required placeholder="09xx xxx xxx" maxLength={80} value={contact} onChange={e => setContact(e.target.value)} />
                </label>
              </div>
              <label className="concierge-field">
                Địa chỉ phòng hoặc link bài đăng *
                <input
                  type="text"
                  required
                  placeholder="VD: Số 18 ngõ 27 Tạ Quang Bửu hoặc link Facebook/RoomMatch..."
                  maxLength={2048} value={roomInfo}
                  onChange={e => setRoomInfo(e.target.value)}
                />
              </label>
              <label className="concierge-field">
                Điều bạn muốn kiểm tra kỹ
                <textarea
                  placeholder="VD: Kiểm tra phòng có ẩm mốc không, giá điện nước thực tế, chỗ để xe..."
                  maxLength={4000} value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </label>
              <button disabled={lead.isPending} aria-busy={lead.isPending} type="submit" className="btn btn-primary">
                <ShieldCheck size={16} /> {lead.isPending ? 'Đang gửi…' : service.cta}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
};
