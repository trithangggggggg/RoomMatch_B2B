import { useEffect, useRef, useState } from 'react';
import { Monitor, Smartphone, X, ExternalLink } from 'lucide-react';
import type { HomepageConfig } from '../../apis/homepageConfig';

const selectors: Record<string,string> = {
  hero: '.discovery-hero', featured: '.featured-band', districts: '.district-grid',
  needs: '.needs-grid', benefits: '.benefits', steps: '.journey-band', postBanner: '.post-banner',
  campusBanner: '.campus-banner', audience: '.audience-grid', mobile: '.mobile-banner',
  verifyService: '.verify-service-band', faqs: '.renter-guide', contact: 'footer',
};

export function CmsPreview({config,block,close,expand}:{config:HomepageConfig;block:string;close?:()=>void;expand?:()=>void}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [mobile,setMobile] = useState(!!close);
  const [ready,setReady] = useState(false);
  const [width,setWidth] = useState(0);
  const size = mobile ? 390 : 1280;
  const scale = Math.min(1,width / size) || 1;
  useEffect(()=>{
    const observer = new ResizeObserver(([entry])=>setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    function receive(e:MessageEvent) {
      if(e.origin===location.origin && e.source===frame.current?.contentWindow && e.data?.type==='cms-ready') setReady(true);
    }
    window.addEventListener('message',receive);
    return ()=>{observer.disconnect();window.removeEventListener('message',receive)};
  },[]);
  useEffect(()=>{
    if(!ready) return;
    frame.current?.contentWindow?.postMessage({type:'cms-draft',config},location.origin);
  },[config,ready]);
  useEffect(()=>{
    if(!ready) return;
    const doc = frame.current?.contentDocument;
    if(!doc) return;
    doc.body.inert = true;
    const syncTheme = ()=>doc.documentElement.dataset.theme = document.documentElement.dataset.theme ?? 'light';
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    const timer = setTimeout(()=>{
      const target = doc.querySelector(selectors[block]);
      if(block==='hero') doc.defaultView?.scrollTo(0,0);
      else if (target && doc.defaultView) {
        // Scroll only the preview document, never its parent editor.
        const top = target.getBoundingClientRect().top + doc.defaultView.scrollY;
        const header = doc.querySelector('.navbar')?.getBoundingClientRect().height ?? 0;
        doc.defaultView.scrollTo(0, Math.max(0, top - header - 12));
      }
    },180);
    return ()=>{clearTimeout(timer);observer.disconnect()};
  },[block,ready,mobile]);
  return <aside className="cms-preview" data-phone={mobile}>
    <div className="cms-preview-tools"><h3>Xem trực tiếp</h3>
      <button aria-pressed={!mobile} aria-label="Máy tính" title="Máy tính" onClick={()=>setMobile(false)}><Monitor size={17}/></button>
      <button aria-pressed={mobile} aria-label="Điện thoại" title="Điện thoại" onClick={()=>setMobile(true)}><Smartphone size={17}/></button>
      {expand && <button aria-label="Mở tab mới" onClick={expand}><ExternalLink size={17}/></button>}
      {close && <button aria-label="Đóng xem trước" onClick={close}><X size={20}/></button>}
    </div>
    <div ref={box} className="cms-viewport">
      <iframe ref={frame} title="Bản nháp trang chủ" src="/?preview=1" tabIndex={-1}
        style={{width:size,height:100/scale+'%',transform:'scale('+scale+')',left:Math.max(0,(width-size)/2)}}/>
    </div>
  </aside>;
}
