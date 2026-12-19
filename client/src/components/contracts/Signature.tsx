import { useRef, useState } from 'react';

export function Signature({ ink, when }: { ink?: string; when?: string }) {
  return <>
    <svg viewBox="0 0 600 200" style={{ width: '100%', maxWidth: 250, display: 'block', margin: 'auto' }} aria-label="Nét ký">
      {ink?.split(';').map((stroke, i) => <polyline key={i} fill="none" stroke="#153e79" strokeWidth={4}
        strokeLinecap="round" strokeLinejoin="round" points={stroke} />)}
    </svg>
    {when && <small>{new Date(when).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} (VN)</small>}
  </>;
}

export function SignatureForm({ landlord, onSign }: { landlord: boolean; onSign: (ink: string) => Promise<void> }) {
  const [ink, setInk] = useState('');
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const drawing = useRef<{ pointer: number; start: string; moved: boolean } | null>(null);
  function point(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.querySelector('svg')!.getBoundingClientRect();
    const x = Math.round(600 * (e.clientX - rect.left) / rect.width);
    const y = Math.round(200 * (e.clientY - rect.top) / rect.height);
    return Math.max(0, Math.min(600,x)) + ',' + Math.max(0, Math.min(200,y));
  }
  async function sign() {
    if (!ink || !agreed || busy) return;
    setBusy(true);
    setError('');
    try { await onSign(ink); }
    catch { setError('Chưa ký được. Kiểm tra lại nét ký và trạng thái dự thảo.'); }
    finally { setBusy(false); }
  }
  return <div className="ink-form">
    <div><strong>Chữ ký {landlord ? 'chủ trọ' : 'người thuê'}</strong>
      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => { setInk(''); setAgreed(false); }}>Ký lại</button>
    </div>
    <div className="ink-pad" aria-label="Vẽ chữ ký" onPointerDown={e => {
      if (!e.isPrimary || busy || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drawing.current = { pointer: e.pointerId, start: point(e), moved: false };
      setAgreed(false);
    }} onPointerMove={e => {
      const pen = drawing.current;
      if (pen?.pointer !== e.pointerId || busy) return;
      const next = point(e);
      if (next === pen.start) return;
      const prefix = pen.moved ? '' : (ink ? ';' : '') + pen.start;
      pen.moved = true;
      pen.start = next;
      setInk(prev => prev.length < 31980 ? prev + prefix + ' ' + next : prev);
    }} onLostPointerCapture={() => { drawing.current = null; }}>
      <Signature ink={ink} />
      {!ink && <span>Dùng chuột, bút hoặc ngón tay để ký</span>}
    </div>
    <label><input type="checkbox" checked={agreed} disabled={busy || !ink} onChange={e => setAgreed(e.target.checked)} />
      Tôi đã đọc các trang và đồng ý ký bản này.{!landlord && ' Xác nhận sẽ kích hoạt hợp đồng và tạo hóa đơn kỳ đầu.'}</label>
    {error && <span role="alert" className="field-error">{error}</span>}
    <button type="button" className="btn btn-primary" disabled={busy || !ink || !agreed} onClick={sign}>
      {busy ? 'Đang lưu…' : landlord ? 'Ký và gửi người thuê' : 'Đồng ý ký hợp đồng'}
    </button>
  </div>;
}
