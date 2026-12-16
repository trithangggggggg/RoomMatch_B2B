import { useEffect, useState, type FormEvent } from 'react';
import { Landmark, Save } from 'lucide-react';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';

interface CompanyContact {
  officeAddress: string;
  contactPhone: string;
  operatingHours: string;
  bankName?: string;
  bankId?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
}

const VIETQR_BANKS = [
  { id: 'vcb', name: 'Vietcombank' },
  { id: 'mb', name: 'MBBank' },
  { id: 'tcb', name: 'Techcombank' },
  { id: 'bidv', name: 'BIDV' },
  { id: 'icb', name: 'VietinBank' },
  { id: 'acb', name: 'ACB' },
  { id: 'tpb', name: 'TPBank' },
  { id: 'vpb', name: 'VPBank' },
  { id: 'stb', name: 'Sacombank' },
  { id: 'vib', name: 'VIB' },
  { id: 'ocb', name: 'OCB' },
  { id: 'shb', name: 'SHB' },
];

export function CompanyContactForm() {
  const { showToast } = useAuth();
  const [contact, setContact] = useState<CompanyContact | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get<CompanyContact>('/admin/company-contact', { signal: controller.signal })
      .then(({ data }) => setContact({
        officeAddress: data.officeAddress || '',
        contactPhone: data.contactPhone || '',
        operatingHours: data.operatingHours || '',
        bankName: data.bankName || 'Vietcombank',
        bankId: data.bankId || 'vcb',
        bankAccountNumber: data.bankAccountNumber || '',
        bankAccountName: data.bankAccountName || '',
      }))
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
      bankName: (contact.bankName || 'Vietcombank').trim(),
      bankId: (contact.bankId || 'vcb').trim().toLowerCase(),
      bankAccountNumber: (contact.bankAccountNumber || '').trim(),
      bankAccountName: (contact.bankAccountName || '').trim().toUpperCase(),
    };
    if (!values.officeAddress || !values.contactPhone || !values.operatingHours) {
      showToast('Vui lòng điền đầy đủ thông tin liên hệ văn phòng.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put<CompanyContact>('/admin/company-contact', values);
      setContact({
        officeAddress: data.officeAddress || '',
        contactPhone: data.contactPhone || '',
        operatingHours: data.operatingHours || '',
        bankName: data.bankName || 'Vietcombank',
        bankId: data.bankId || 'vcb',
        bankAccountNumber: data.bankAccountNumber || '',
        bankAccountName: data.bankAccountName || '',
      });
      showToast('Đã lưu thông tin công ty & tài khoản ngân hàng Sàn.', 'success');
    } catch {
      showToast('Lưu thông tin thất bại. Vui lòng thử lại.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="company-settings">
      <header><h3>Thông tin công ty &amp; vận hành</h3>
        <p>Thông tin liên hệ, lịch làm việc và tài khoản ngân hàng nhận cọc / Hóa đơn kỳ 1 của Sàn.</p>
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

          <fieldset disabled={saving} style={{ marginTop: '1.25rem' }}>
            <legend style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Landmark size={15} /> Tài khoản ngân hàng Sàn (VietQR &amp; SePay)
            </legend>
            <div className="company-fields">
              <label>Ngân hàng
                <select
                  className="input-control"
                  value={contact.bankId || 'vcb'}
                  onChange={e => {
                    const picked = VIETQR_BANKS.find(b => b.id === e.target.value);
                    setContact({
                      ...contact,
                      bankId: e.target.value,
                      bankName: picked ? picked.name : contact.bankName,
                    });
                  }}
                >
                  {VIETQR_BANKS.map(bank => (
                    <option key={bank.id} value={bank.id}>{bank.name} ({bank.id.toUpperCase()})</option>
                  ))}
                </select>
              </label>
              <label>Số tài khoản nhận tiền
                <input
                  className="input-control"
                  type="text"
                  placeholder="VD: 1029384756"
                  maxLength={50}
                  value={contact.bankAccountNumber || ''}
                  onChange={e => setContact({ ...contact, bankAccountNumber: e.target.value })}
                />
              </label>
              <label className="company-address">Tên chủ tài khoản (viết hoa không dấu)
                <input
                  className="input-control"
                  type="text"
                  placeholder="VD: CONG TY TNHH ROOMMATCH"
                  maxLength={120}
                  value={contact.bankAccountName || ''}
                  onChange={e => setContact({ ...contact, bankAccountName: e.target.value })}
                />
              </label>
            </div>
            <p style={{ margin: '8px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Tài khoản này sẽ tự động tạo mã <strong>VietQR</strong> cho khách đặt cọc giữ phòng (50.000 đ), thanh toán Hóa đơn kỳ 1 và dùng để đối soát Webhook SePay sau này.
            </p>
          </fieldset>

          <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: '1rem' }}>
            <Save size={18} /> {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
          </button>
        </form>
      ) : <p role="status">Đang tải thông tin công ty...</p>}
    </section>
  );
}
