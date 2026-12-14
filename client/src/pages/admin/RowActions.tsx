import { useId, useRef, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';

export function RowActions({children}:{children:ReactNode}) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  return <>
    <button className="btn btn-sm btn-outline" popoverTarget={id} aria-label="Thao tác khác" title="Thao tác khác"
      onClick={e=>{
        const rect = e.currentTarget.getBoundingClientRect();
        const scale = Number(getComputedStyle(e.currentTarget).getPropertyValue('--admin-scale')) || 1;
        const style = menu.current!.style;
        style.right = Math.max(8,(innerWidth-rect.right)/scale)+'px';
        style.top = innerHeight-rect.bottom>180 ? rect.bottom/scale+4+'px' : 'auto';
        style.bottom = innerHeight-rect.bottom>180 ? 'auto' : (innerHeight-rect.top)/scale+4+'px';
      }}><Ellipsis size={16}/></button>
    <div id={id} ref={menu} popover="auto" className="admin-actions" onClick={()=>menu.current?.hidePopover()}>{children}</div>
  </>;
}
