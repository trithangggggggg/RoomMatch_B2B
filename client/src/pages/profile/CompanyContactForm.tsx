import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';

interface CompanyContact {
  officeAddress: string;
  contactPhone: string;
  operatingHours: string;
}

export function CompanyContactForm() {
  const { showToast } = useAuth();
  const [contact, setContact] = useState<CompanyContact | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get<CompanyContact>('/admin/company-contact', { signal: controller.signal })
      .then(({ data }) => setContact(data))
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!contact) return;
    const values = {
      officeAddress: contact.officeAddress.trim(),
      contactPhone: contact.contactPhone.trim(),
      operatingHours: contact.operatingHours.trim(),
    };
    if (Object.values(values).includes('')) {
      showToast('Vui lòng điền đầy đủ thông tin công ty.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put<CompanyContact>('/admin/company-contact', values);
      setContact(data);
      showToast('Đã lưu thông tin công ty.', 'success');
    } catch {
      showToast('Lưu thông tin công ty thất bại. Vui lòng thử lại.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="company-settings">
      <header><h3>Thông tin công ty &amp; vận hành</h3>
        <p>Thông tin liên hệ và lịch làm việc dùng chung cho toàn hệ thống.</p>
      </header>
      {loadFailed ? (
        <div role="alert">
          <p>Không thể tải thông tin công ty.</p>
          <button className="btn btn-outline" onClick={() => { setLoadFailed(false); setAttempt(n => n + 1); }}>Thử lại</button>
        </div>
      ) : contact ? (
        <form onSubmit={save}>
          <fieldset disabled={saving}>
            <legend>Liên hệ văn phòng</legend>
            <div className="company-fields">
              <label>Số điện thoại liên hệ
                <input className="input-control" type="tel" placeholder="Nhập số điện thoại văn phòng" required maxLength={32}
                  value={contact.contactPhone} onChange={e => setContact({ ...contact, contactPhone: e.target.value })} />
              </label>
              <label>Thời gian hoạt động
                <input className="input-control" placeholder="Ví dụ: Thứ Hai – Thứ Sáu, 08:00 – 17:30" required maxLength={255}
                  value={contact.operatingHours} onChange={e => setContact({ ...contact, operatingHours: e.target.value })} />
              </label>
              <label className="company-address">Địa chỉ văn phòng
                <textarea className="input-control" rows={2} placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố" required maxLength={255}
                  value={contact.officeAddress} onChange={e => setContact({ ...contact, officeAddress: e.target.value })} />
              </label>
            </div>
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={18} /> {saving ? 'Đang lưu...' : 'Lưu thông tin công ty'}
          </button>
        </form>
      ) : <p role="status">Đang tải thông tin công ty...</p>}
    </section>
  );
}
