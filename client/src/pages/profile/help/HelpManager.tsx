import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, CircleHelp, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Publication } from './HelpCenter';
import { HelpEditor } from './HelpEditor';
import './HelpManager.css';

type Mode = 'faq' | 'policy';
type Edit = { source: Publication; index: number; remove: boolean };

const audiences = { ALL: 'Chung', ADMIN: 'Nội bộ', LANDLORD: 'Chủ trọ', TENANT: 'Người thuê' };
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd');

export default function HelpManager({ publication, mode }: { publication: Publication; mode: Mode }) {
  const { questions, chapters } = publication;
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState('');
  const [edit, setEdit] = useState<Edit>();
  const faq = mode === 'faq';
  const rows = faq ? questions.map(([id, audience, title, answer], index) => ({
    id, index, title, text: answer, tag: audiences[audience],
    subtitle: chapters.find(c => c.id === id)?.title ?? '', locked: '',
  })) : chapters.map(({ id, title, summary, clauses }, index) => ({
    id, index, title, text: clauses.flat().join(' '), subtitle: summary, tag: clauses.length + ' mục',
    locked: ['lich-hen', 'pham-vi'].includes(id) ? 'Chương được liên kết từ hệ thống' :
      questions.some(q => q[0] === id) ? 'Chuyển các câu hỏi sang chương khác trước khi xóa' : '',
  }));
  const words = fold(search.trim()).split(/\s+/);
  const visible = rows.filter(row => {
    const haystack = fold([row.title, row.tag, row.subtitle, row.text].join(' '));
    return (!topic || row.id === topic) && words.every(w => haystack.includes(w));
  });
  const open = (index: number, remove = false) => setEdit({ source: publication, index, remove });
  return <div className="help-center hm">
    <div className="hm-line">
      <Link to="."><ArrowLeft size={16}/>Cài đặt</Link>
      <Link to={'?help=' + mode}><Eye size={16}/>Xem bản đang hiển thị</Link>
    </div>
    <div className="hm-line hm-title">
      <h2>Trung tâm trợ giúp</h2>
      <button className="hm-add" onClick={() => open(-1)}><Plus size={17}/>{faq ? 'Thêm câu hỏi' : 'Thêm chương'}</button>
    </div>
    <div className="hm-panel">
      <nav aria-label="Quản lý nội dung trợ giúp">
        <Link to="?help=faq&manage=1" aria-current={faq ? 'page' : undefined}><CircleHelp size={17}/>Hỏi đáp <b>{questions.length}</b></Link>
        <Link to="?help=policy&manage=1" aria-current={!faq ? 'page' : undefined}><BookOpen size={17}/>Chính sách <b>{chapters.length}</b></Link>
      </nav>
      <div className="hc-tools">
        <label className="hc-search"><Search size={17}/><input type="search" aria-label="Tìm nội dung" value={search}
          placeholder={faq ? 'Tìm câu hỏi, câu trả lời…' : 'Tìm chương, điều khoản…'} onChange={e => setSearch(e.target.value)}/></label>
        {faq && <select aria-label="Lọc theo chương" value={topic} onChange={e => setTopic(e.target.value)}>
          <option value="">Tất cả chủ đề</option>
          {chapters.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>}
      </div>
      {faq && <div className="hm-source">FAQ trong Cài đặt <Link to="/admin/homepage">Sửa cẩm nang trang chủ →</Link></div>}
      {!visible.length && <p className="hm-empty">Chưa có nội dung phù hợp.</p>}
      {visible.map(row => <div className="hm-row" key={row.index}>
        <button className="hm-item" onClick={() => open(row.index)}>
          <strong>{row.title}</strong><small>{row.subtitle}</small>
        </button>
        <span>{row.tag}</span>
        <div>
          <button aria-label={'Sửa ' + row.title} title="Chỉnh sửa" onClick={() => open(row.index)}><Pencil size={16}/></button>
          <button aria-label={'Xóa ' + row.title} title={row.locked || 'Xóa'} disabled={!!row.locked}
            onClick={() => open(row.index, true)}><Trash2 size={16}/></button>
        </div>
      </div>)}
    </div>
    {edit && <HelpEditor {...edit} faq={faq} onClose={() => setEdit(undefined)} onPublished={() => {
      setEdit(undefined);
      setTopic('');
      setSearch('');
    }}/>}
  </div>;
}
