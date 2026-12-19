import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../../apis/axiosClient';
import { FormDialog } from '../../../components/modals/FormDialog';
import { useAuth } from '../../../store/AuthContext';
import type { Publication } from './HelpCenter';
import type { Chapter } from './policies';
import type { Question } from './questions';

type Props = {
  source: Publication; faq: boolean; index: number; remove: boolean;
  onClose: () => void; onPublished: () => void;
};

function update<T>(items: readonly T[], index: number, remove: boolean, value: T) {
  const next = [...items];
  if (remove) next.splice(index, 1);
  else next[index < 0 ? next.length : index] = value;
  return next;
}

export function HelpEditor({ source, faq, index, remove, onClose, onPublished }: Props) {
  const { chapters, questions } = source;
  const [q, setQ] = useState<Question>(() => questions[index] ?? [chapters[0].id, 'ALL', '', '']);
  const [c, setC] = useState<Chapter>(() => chapters[index] ?? {
    id: 'c-' + crypto.randomUUID(), title: '', summary: '', clauses: [['', '']],
  });
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cache = useQueryClient();
  const { showToast } = useAuth();
  const title = faq ? q[2] : c.title;
  const kind = faq ? 'câu hỏi' : 'chương';
  function changeQuestion(i: number, value: string) {
    const next: Question = [...q];
    next[i] = value;
    setQ(next);
  }
  function changeClause(i: number, value: [string, string]) {
    setC({ ...c, clauses: update(c.clauses, i, false, value) });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    setError('');
    if (!remove && !preview) {
      if (!event.currentTarget.reportValidity()) return;
      if (!title.trim() || (faq ? !q[3].trim() : !c.summary.trim() || c.clauses.flat().some(s => !s.trim()))) {
        setError('Vui lòng điền đủ nội dung, không chỉ nhập khoảng trắng.');
        return;
      }
      if (faq && questions.some((item, i) => i !== index && item[2].trim().toLowerCase() === title.trim().toLowerCase())) {
        setError('Câu hỏi này đã có trong danh sách.');
        return;
      }
      setPreview(true);
      return;
    }
    const payload = faq ? { ...source, questions: update(questions, index, remove, q) }
      : { ...source, chapters: update(chapters, index, remove, c) };
    setBusy(true);
    try {
      const result = await api.put<Publication>('/admin/help-center', payload);
      cache.setQueryData(['help-center', 'ADMIN'], result.data);
      showToast(remove ? 'Đã xóa ' + kind : 'Đã xuất bản ' + kind, 'success');
      onPublished();
    } catch (err) {
      setError(isAxiosError(err) && err.response?.data?.message || 'Không thể cập nhật. Vui lòng thử lại.');
    } finally { setBusy(false); }
  }

  return <FormDialog title={(remove ? 'Xóa ' : preview ? 'Xem trước ' : index < 0 ? 'Thêm ' : 'Sửa ') + kind}
    size={remove ? 'small' : 'wide'} busy={busy} onClose={onClose} onSubmit={submit} error={error} danger={remove}
    submitLabel={remove ? 'Xóa' : preview ? 'Xuất bản' : 'Xem trước'}>
    {remove ? <p>Xóa “{title}” khỏi bản đang hiển thị? Thay đổi sẽ có hiệu lực ngay.</p> :
      preview ? <div className="hm-preview">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => { setPreview(false); setError(''); }}>Sửa tiếp</button>
        <small>{faq && q[1] === 'ADMIN' ? 'Chỉ quản trị viên xem được' : 'Hiển thị cho mọi tài khoản sau khi xuất bản'}</small>
        <h3>{title}</h3><p>{faq ? q[3] : c.summary}</p>
        {!faq && c.clauses.map(([heading, text], i) => <section key={i}><strong>{i + 1}. {heading}</strong><p>{text}</p></section>)}
      </div> : faq ? <div className="hm-fields">
        <div className="hm-pair">
          <label>Chủ đề<select className="input-control" value={q[0]} onChange={e => changeQuestion(0, e.target.value)}>
            {chapters.map(ch => <option key={ch.id} value={ch.id}>{ch.title}</option>)}
          </select></label>
          <label>Ưu tiên hiển thị<select className="input-control" value={q[1]} onChange={e => changeQuestion(1, e.target.value)}>
            <option value="ALL">Chung</option><option value="TENANT">Người thuê</option>
            <option value="LANDLORD">Chủ trọ</option><option value="ADMIN">Chỉ quản trị viên</option>
          </select></label>
        </div>
        <label>Câu hỏi<textarea required className="input-control" rows={2} value={q[2]} maxLength={300} onChange={e => changeQuestion(2, e.target.value)}/></label>
        <label>Câu trả lời<textarea required className="input-control" rows={6} value={q[3]} maxLength={6000} onChange={e => changeQuestion(3, e.target.value)}/></label>
      </div> : <div className="hm-fields">
        <label>Tên chương<input required className="input-control" maxLength={180} value={c.title} onChange={e => setC({ ...c, title: e.target.value })}/></label>
        <label>Tóm tắt<textarea required className="input-control" rows={2} maxLength={1000} value={c.summary} onChange={e => setC({ ...c, summary: e.target.value })}/></label>
        {c.clauses.map(([heading, text], i) => <section key={i}>
          <div className="hm-line"><strong>Điều khoản {i + 1}</strong>
            <button type="button" className="btn btn-outline btn-sm" aria-label={'Bỏ điều khoản ' + (i + 1)} disabled={c.clauses.length === 1}
              onClick={() => setC({ ...c, clauses: c.clauses.filter((_, n) => n !== i) })}><Trash2 size={15}/></button>
          </div>
          <input className="input-control" aria-label={'Tiêu đề ' + (i + 1)} required placeholder="Tiêu đề" maxLength={180} value={heading} onChange={e => changeClause(i, [e.target.value, text])}/>
          <textarea className="input-control" aria-label={'Nội dung ' + (i + 1)} required rows={4} placeholder="Nội dung" maxLength={6000} value={text} onChange={e => changeClause(i, [heading, e.target.value])}/>
        </section>)}
        <button type="button" className="btn btn-outline" disabled={c.clauses.length >= 50} onClick={() => setC({ ...c, clauses: [...c.clauses, ['', '']] })}><Plus size={16}/>Thêm điều khoản</button>
      </div>}
  </FormDialog>;
}
