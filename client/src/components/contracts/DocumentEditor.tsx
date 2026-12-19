import { useState } from 'react';
import { readAgreement, type DraftDocument } from './contractDocument';
import './document.css';

export function DocumentEditor({ value, onChange, busy, setBusy }: {
  value: DraftDocument;
  onChange: (doc: DraftDocument) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const [error, setError] = useState('');
  async function upload(file: File) {
    setBusy(true);
    setError('');
    try {
      const documentPages = await readAgreement(file);
      onChange({ ...value, documentPages });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được tài liệu.');
    } finally { setBusy(false); }
  }
  return <fieldset className="document-fields" disabled={busy}>
    <legend>Nội dung và trình bày</legend>
    <label>Tiêu đề<input required className="input-control" maxLength={120} value={value.documentTitle}
      onChange={e => onChange({ ...value, documentTitle: e.target.value })} /></label>
    <div className="document-styles">
      {(['classic','modern','minimal'] as const).map((style, i) =>
        <button type="button" key={style} aria-pressed={style === value.documentStyle}
          onClick={() => onChange({ ...value, documentStyle: style })}>
          <span style={{ fontFamily: i === 0 ? 'Georgia,serif' : 'Arial,sans-serif', fontWeight: i === 1 ? 800 : 400 }}>Aa</span>
          {['Cổ điển','Hiện đại','Tối giản'][i]}
        </button>)}
    </div>
    <label>Điều khoản riêng
      <textarea className="input-control" rows={5} maxLength={12000} value={value.customTerms}
        placeholder="Thời gian bàn giao, nội quy, tài sản kèm theo…"
        onChange={e => onChange({ ...value, customTerms: e.target.value })} />
    </label>
    <label>Tải hợp đồng riêng · PDF tối đa 5 MB, 8 trang
      <input type="file" accept="application/pdf,.pdf" onChange={e => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = '';
        if (file) void upload(file);
      }} />
    </label>
    {busy && <small role="status">Đang tạo bản xem trước…</small>}
    {error && <small role="alert" className="field-error">{error}</small>}
    {!!value.documentPages.length && <div>{value.documentPages.length} trang đã tải
      <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange({ ...value, documentPages: [] })}>Gỡ PDF</button>
    </div>}
    <small>Để trống cả hai mục để dùng điều khoản mẫu. Nội dung riêng thay thế điều khoản mẫu. Thông tin hai bên, giá và kỳ thuê luôn được giữ. Kiểm tra từng trang ảnh khi xem trước.</small>
  </fieldset>;
}
