import { lazy, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../../apis/axiosClient';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, CircleHelp, List, Mail, MessageSquare, Phone, Search, X } from 'lucide-react';
import { useHomepageConfig } from '../../../apis/homepageConfig';
import { useChat } from '../../../store/ChatContext';
import type { User } from '../../../types';
import { chapters as defaults, type Chapter } from './policies';
import { questions as initialQuestions, type Question } from './questions';

const HelpManager = lazy(() => import('./HelpManager'));
export type Publication = { version: number | null; chapters: readonly Chapter[]; questions: Question[] };
const initial: Publication = { version: null, chapters: defaults, questions: initialQuestions };

type Mode = 'faq' | 'policy';
type Role = User['role'];
const names = { TENANT: 'Người thuê', LANDLORD: 'Chủ trọ', ADMIN: 'Quản trị viên' };
const policy = '?help=policy';
const chapterLink = (id: string) => policy + '&chapter=' + id;
const number = (index: number) => String(index + 1).padStart(2, '0');

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd');
}

type Config = ReturnType<typeof useHomepageConfig>['data'];

function Contact({ config }: { config: Config }) {
  const contact = config?.contact;
  if (!contact?.email && !contact?.hotline) return null;
  return <aside className="hc-contact" aria-label="Liên hệ hỗ trợ">
    <div><strong>Vẫn cần trợ giúp?</strong><p>Chuẩn bị mã giao dịch nếu có. Không gửi mật khẩu hoặc OTP.</p></div>
    {contact.hotline && <a href={'tel:' + contact.hotline.replace(/[^+0-9]/g, '')}><Phone size={16}/>{contact.hotline}</a>}
    {contact.email && <a href={'mailto:' + contact.email}><Mail size={16}/>{contact.email}</a>}
  </aside>;
}

function Reader({ chapter, index, total }: { chapter: Chapter; index: number; total: number }) {
  return <article className="hc-paper"><div>
    <span className="hc-eyebrow">Chương {number(index)} / {total}</span>
    <h2>{chapter.title}</h2>
    <p className="hc-lead">{chapter.summary}</p>
    {chapter.clauses.map(([label, content], i) => <section key={i}>
      <h3><span>{index + 1}.{i + 1}</span> {label}</h3>
      <p>{content}</p>
    </section>)}
  </div></article>;
}

function Directory({ mode, role, config, publication }: { mode: Mode; role: Role; config: Config; publication: Publication }) {
  const { questions, chapters } = publication;
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const faq = mode === 'faq';
  const words = normalize(query.trim()).split(/\s+/);
  function matches(...values: string[]) {
    const content = normalize(values.join(' '));
    return words.every(word => content.includes(word));
  }
  const entries = questions.filter(([, audience]) => audience !== 'ADMIN' || role === 'ADMIN');
  if (config?.faqs.enabled) {
    for (const { question, answer } of config.faqs.items) {
      if (question.trim() && answer.trim() && !entries.some(([, , title]) => title === question.trim())) {
        entries.push(['pham-vi', 'ALL', question.trim(), answer.trim()]);
      }
    }
  }
  const topics = chapters.filter(c => entries.some(([id]) => id === c.id));
  const results = entries.filter(([id, audience, title, answer]) =>
    (!topic || topic === id) && matches(title, answer, namesFor(audience), chapters.find(c => c.id === id)?.title || '')
  ).sort((a, b) => priority(a[1]) - priority(b[1]));
  function namesFor(audience: Question[1]) {
    return audience === 'ALL' ? 'Chung' : names[audience];
  }
  function priority(audience: Question[1]) {
    if (audience === role) return 0;
    return audience === 'ALL' ? 1 : 2;
  }
  const visible = chapters.filter(c => matches(c.title, c.summary, ...c.clauses.flat()));
  const total = faq ? results.length : visible.length;
  return <>
    <div className="hc-hero">
      <span className="hc-eyebrow">{faq ? 'Trợ giúp · ' + names[role] : 'Tài liệu hướng dẫn · Trozi'}</span>
      <h2>{faq ? 'Câu hỏi thường gặp' : 'Chính sách sàn'}</h2>
      <p>{faq ? 'Các câu hỏi dành cho vai trò của bạn được xếp trước.' :
        'Tra cứu quy trình, quyền và trách nhiệm từ lúc tìm phòng đến khi thanh lý cọc.'}</p>
      <div className="hc-tools">
        <div className="hc-search">
          <Search size={18} aria-hidden/>
          <input aria-label={faq ? 'Tìm câu hỏi' : 'Tìm trong chính sách'} value={query}
            onChange={e => setQuery(e.target.value)} placeholder={faq ? 'Tìm câu hỏi, ví dụ “hoàn cọc”' : 'Tìm trong toàn bộ chính sách'}/>
          {query && <button aria-label="Xóa từ khóa" onClick={() => setQuery('')}><X size={17}/></button>}
        </div>
        {faq && <select aria-label="Chủ đề" value={topic} onChange={e => setTopic(e.target.value)}>
          <option value="">Tất cả chủ đề</option>
          {topics.map(c => <option key={c.id} value={c.id}>{c.id === 'pham-vi' ? 'Cẩm nang' : c.title}</option>)}
        </select>}
      </div>
    </div>
    <div className="hc-count">
      <strong role="status">{total} {faq ? 'câu hỏi' : 'chương'}</strong>
      {!faq && <Link to={chapterLink('all')}><BookOpen size={16}/>Đọc toàn bộ</Link>}
    </div>
    {total === 0 && <div className="hc-empty">
      <h3>Chưa tìm thấy nội dung phù hợp</h3>
      <p>Thử từ khóa ngắn hơn như “cọc”, “OTP” hoặc “hợp đồng”.</p>
      <button onClick={() => { setTopic(''); setQuery(''); }}>Xóa bộ lọc</button>
    </div>}
    {faq ? <div className="hc-faq">
      {results.map(([id, audience, title, answer]) => <details key={title}>
        <summary><span><small>{namesFor(audience)}</small>{title}</span><ChevronDown size={19} aria-hidden/></summary>
        <div><p>{answer}</p>
          {id !== 'pham-vi' && <Link to={chapterLink(id)}>Xem chính sách liên quan <ArrowRight size={15}/></Link>}
        </div>
      </details>)}
    </div> : <nav aria-label="Mục lục chính sách" className="hc-toc">
      {visible.map(c => <Link to={chapterLink(c.id)} key={c.id}>
        <span className="hc-no">{number(chapters.indexOf(c))}</span>
        <div><strong>{c.title}</strong><p>{c.summary}</p></div>
        <ChevronRight size={18} aria-hidden/>
      </Link>)}
    </nav>}
  </>;
}

export default function HelpCenter({ mode, role }: { mode: Mode; role: Role }) {
  const { data } = useHomepageConfig();
  const { openChat, unreadTotal } = useChat();
  const [params] = useSearchParams();
  const managing = role === 'ADMIN' && params.get('manage') === '1';
  const query = useQuery({
    queryKey: ['help-center', role],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<Publication>('/help-center', { signal });
      return data.chapters && data.questions ? data : initial;
    },
    staleTime: 0,
    retry: 1,
  });
  const publication = query.data ?? initial;
  const { chapters } = publication;
  const id = mode === 'policy' ? params.get('chapter') : null;
  const index = chapters.findIndex(c => c.id === id);
  const reading = index >= 0 || id === 'all';
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    start.current?.focus({ preventScroll: true });
    start.current?.scrollIntoView({ block: 'start' });
  }, [id, mode, managing, query.isPending]);
  if (query.isPending) return <p role="status">Đang tải tài liệu…</p>;
  if (query.isError) return <p role="alert">Chưa tải được bản mới nhất. <button className="btn btn-outline" onClick={() => query.refetch()}>Thử lại</button></p>;
  if (managing) return <HelpManager key={mode} mode={mode} publication={publication}/>;
  return <div className="help-center" tabIndex={-1} ref={start}>
    <nav className="hc-nav" aria-label="Điều hướng trợ giúp">
      <div className="hc-return">
        <Link to="." className="hc-back"><ArrowLeft size={17}/>Cài đặt</Link>
        {role === 'ADMIN' && <Link to={'?help=' + mode + '&manage=1'}>Quản lý nội dung</Link>}
        {role !== 'ADMIN' && <button className="hc-chat" onClick={() => openChat()}>
          <MessageSquare size={17}/>Tin nhắn{unreadTotal > 0 && ' (' + unreadTotal + ')'}
        </button>}
      </div>
      <Link to="?help=faq" aria-current={mode === 'faq' ? 'page' : undefined}><CircleHelp size={17}/>Hỏi đáp</Link>
      <Link to={policy} aria-current={mode === 'policy' ? 'page' : undefined}><BookOpen size={17}/>Chính sách sàn</Link>
    </nav>
    {reading ? <>
      <div className="hc-count"><Link to={policy}><List size={17}/>Mục lục chính sách</Link>
        {index >= 0 && <Link to={chapterLink('all')}>Đọc toàn bộ</Link>}
      </div>
      {id === 'all' ? chapters.map((c, i) => <Reader key={c.id} chapter={c} index={i} total={chapters.length}/>) :
        <Reader chapter={chapters[index]} index={index} total={chapters.length}/>}
      <nav className="hc-pager" aria-label="Chuyển chương">
        {index > 0 && <Link to={chapterLink(chapters[index - 1].id)}><ArrowLeft size={16}/>Chương trước</Link>}
        {index >= 0 && index + 1 < chapters.length ?
          <Link to={chapterLink(chapters[index + 1].id)}>Chương sau<ArrowRight size={16}/></Link> :
          <Link to={policy}><List size={16}/>Về mục lục</Link>}
      </nav>
    </> : <Directory key={mode} mode={mode} role={role} config={data} publication={publication}/>}
    <Contact config={data}/>
  </div>;
}
