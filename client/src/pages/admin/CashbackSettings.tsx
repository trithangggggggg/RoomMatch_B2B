import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Gift, RefreshCw } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { money } from '../../utils/money';
import './CashbackSettings.css';

interface Settings {
  version: number;
  commercialFeesEnabled: boolean;
  cashbackEnabled: boolean;
  cashbackRateOfCommission: number;
  cashbackMin: number;
  cashbackMax: number;
}
type Warning = { id: number; entityId: number; createdAt: string; details: string };
const url = '/admin/platform-settings';
const schedule = (commercial: boolean) => commercial ? 'Thương mại (10–25%)' : 'Beta (5–10%)';

export function CashbackSettings() {
  const { showToast } = useAuth();
  const [saved, setSaved] = useState<Settings>();
  const [commercial, setCommercial] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [percent, setPercent] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<Warning[]>();

  function populate(data: Settings) {
    setSaved(data);
    setCommercial(data.commercialFeesEnabled);
    setEnabled(data.cashbackEnabled);
    setPercent(String(Math.round(data.cashbackRateOfCommission * 10000) / 100));
    setMin(String(data.cashbackMin));
    setMax(String(data.cashbackMax));
  }

  const reload = useCallback(async () => {
    setBusy(true);
    try {
      populate((await api.get<Settings>(url)).data);
    } catch {
      showToast('Không tải được cấu hình quà dọn phòng.', 'error');
    } finally {
      setBusy(false);
    }
  }, [showToast]);

  useEffect(() => { void reload(); }, [reload]);

  const loadWarnings = async () => {
    try {
      setWarnings((await api.get<Warning[]>(url + '/cashback-warnings')).data);
    } catch {
      showToast('Không tải được cảnh báo quà dọn phòng.', 'error');
    }
  };

  const rate = Math.round(Number(percent) * 100) / 10000;
  const valid = rate > 0 && rate <= 1 && Number.isSafeInteger(+min) && Number.isSafeInteger(+max)
    && +min > 0 && +max >= +min;
  const changed = saved && (commercial !== saved.commercialFeesEnabled || enabled !== saved.cashbackEnabled
    || rate !== saved.cashbackRateOfCommission || +min !== saved.cashbackMin || +max !== saved.cashbackMax);
  const exampleFee = 500000;
  const gift = enabled && exampleFee >= +min ? Math.min(+max, Math.max(+min, Math.round(exampleFee * rate))) : 0;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!saved || !valid || !changed || busy) return;
    const result = await Swal.fire({
      title: 'Lưu chính sách kỳ đầu?',
      text: 'Biểu phí ' + schedule(commercial) + ' áp dụng cho dự thảo mới. '
        + (enabled ? 'Khi ký hợp đồng thương mại, khách đủ điều kiện được trừ ' + percent + '% phí Sàn, từ '
          + money(+min) + ' đến ' + money(+max) + '.' : 'Tắt quà cho hóa đơn mới.')
        + ' Hóa đơn đã phát hành giữ nguyên.',
      icon: commercial !== saved.commercialFeesEnabled ? 'warning' : 'question',
      showCancelButton: true, focusCancel: true, confirmButtonText: 'Lưu thay đổi', cancelButtonText: 'Quay lại',
    });
    if (!result.isConfirmed) return;
    setBusy(true);
    try {
      const response = await api.put<Settings>(url, {
        version: saved.version, commercialFeesEnabled: commercial, cashbackEnabled: enabled,
        cashbackRateOfCommission: rate, cashbackMin: Number(min), cashbackMax: Number(max),
      });
      populate(response.data);
      showToast('Đã lưu chính sách quà dọn phòng.', 'success');
    } catch (error) {
      const message = (error as { response?: { data?: {message?: string} } }).response?.data?.message;
      showToast(message ?? 'Không lưu được cấu hình. Vui lòng tải lại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return <details className="cashback-settings">
    <summary>
      <Gift size={17} aria-hidden /> Quà dọn phòng &amp; biểu phí
      {saved && <span>{saved.cashbackEnabled ? 'Đang bật' : 'Đang tắt'} · {schedule(saved.commercialFeesEnabled)}</span>}
    </summary>
    <form onSubmit={save}>
      {saved && <>
        <fieldset disabled={busy}>
          <label>Biểu phí cho dự thảo mới
            <select className="input-control" value={commercial ? 'commercial' : 'beta'} onChange={e => {
              const next = e.target.value === 'commercial';
              setCommercial(next);
              if (!next) setEnabled(false);
            }}>
              <option value="beta">{schedule(false)}</option>
              <option value="commercial">{schedule(true)}</option>
            </select>
          </label>
          <label>Tỷ lệ trích từ phí Sàn (%)
            <input className="input-control" type="number" required min="0.01" max={100} step="0.01"
              value={percent} onChange={e => setPercent(e.target.value)} />
          </label>
          <label>Mức sàn (đ)
            <input className="input-control" type="number" required min={1} step={1}
              value={min} onChange={e => setMin(e.target.value)} />
          </label>
          <label>Mức trần (đ)
            <input className="input-control" type="number" required min={Number(min) || 1} step={1}
              value={max} onChange={e => setMax(e.target.value)} />
          </label>
        </fieldset>
        <label className="cashback-switch">
          <input type="checkbox" role="switch" disabled={busy || !commercial} checked={enabled}
            onChange={e => setEnabled(e.target.checked)} />
          Bật quà dọn phòng cho hóa đơn kỳ 1
        </label>
        {!commercial && <p>Chỉ có thể bật quà khi áp dụng biểu phí thương mại.</p>}
        <p>Mỗi khách nhận tối đa một lần trong 6 tháng. Phí sau ưu đãi uy tín phải đủ mức sàn. Quà do RoomMatch chi trả.</p>
        {!valid ? <p role="alert">Kiểm tra tỷ lệ và hai mức tiền. Mức trần phải bằng hoặc cao hơn mức sàn.</p>
          : enabled && <div className="cashback-example">
            <span>Phí Sàn ví dụ <b>{money(exampleFee)}</b></span>
            <span>Quà trừ vào hóa đơn <b>{money(gift)}</b></span>
            <span>Doanh thu ròng <b>{money(exampleFee - gift)}</b></span>
          </div>}
      </>}
      <div className="cashback-buttons">
        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={reload}>
          <RefreshCw size={14}/> Tải lại
        </button>
        <button className="btn btn-primary btn-sm" disabled={!changed || !valid || busy}>Lưu cấu hình</button>
      </div>
    </form>
    <details onToggle={e => { if (e.currentTarget.open) void loadWarnings(); }}>
      <summary>Cảnh báo trùng thông tin và định danh gần đây</summary>
      {warnings?.length === 0 && <p>Chưa có cảnh báo.</p>}
      {warnings?.map(w => <p key={w.id}>
        <time>{new Date(w.createdAt).toLocaleString('vi-VN')}</time> · HĐ #{w.entityId} · {w.details}
      </p>)}
    </details>
  </details>;
}
