import { useEffect } from 'react';

export function fieldError(name:string, value:unknown):string {
  if (name==='featuredRoomIds') return '';
  if (Array.isArray(value)) return value.map(v=>fieldError(name,v)).find(Boolean) || '';
  if (value && typeof value==='object') return Object.entries(value).map(([k,v])=>fieldError(k,v)).find(Boolean) || '';
  if (typeof value!=='string') return '';
  if (!value.trim() && !['badge','zalo'].includes(name)) return 'Vui lòng nhập nội dung.';
  if (name==='email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Email không hợp lệ.';
  if (name==='to' && value!=='post' && !/^\/(?![/\\])/.test(value)) return 'Nhập đường dẫn bắt đầu bằng / hoặc post.';
  if (['photos','image'].includes(name) && (!/^(https?:\/\/|\/(?![/\\]))/i.test(value) || !URL.canParse(value,location.origin))) return 'Dùng URL http(s) hoặc đường dẫn /home/…';
  return '';
}

export function useDraftWarning(dirty:boolean) {
  useEffect(()=>{
    if (!dirty) return;
    const question = 'Bạn có thay đổi chưa lưu. Rời trang và bỏ thay đổi?';
    function unload(e:BeforeUnloadEvent) {e.preventDefault();e.returnValue=true}
    function click(e:MouseEvent) {
      const link = e.target instanceof Element && e.target.closest('a');
      if (!link || link.target==='_blank' || e.ctrlKey || e.metaKey || e.shiftKey || link.href===location.href) return;
      if (!confirm(question)) {e.preventDefault();e.stopPropagation()}
    }
    function navigate(e:Event) {
      const event = e as Event & {destination:{url:string}};
      if(('navigationType' in event && event.navigationType==='traverse') && event.cancelable && event.destination.url!==location.href && !confirm(question)) event.preventDefault();
    }
    const nav = (window as Window & {navigation?: EventTarget}).navigation;
    window.addEventListener('beforeunload',unload);
    nav?.addEventListener('navigate',navigate);
    document.addEventListener('click',click,true);
    return ()=>{
      window.removeEventListener('beforeunload',unload);
      nav?.removeEventListener('navigate',navigate);
      document.removeEventListener('click',click,true);
    };
  },[dirty]);
}
