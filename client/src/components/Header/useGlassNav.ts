import { useLayoutEffect, useRef } from 'react';

/** Size the shared highlight to the actual link, including after font or layout changes. */
export function useGlassNav(path: string, adminHeader: boolean) {
  const ref = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll<HTMLElement>('.nav-link'));
    function place() {
      if (!nav) return;
      const link = links.find(el => el.matches(':hover')) ??
        links.find(el => el.matches(':focus-visible')) ??
        links.find(el => el.matches('.active'));
      nav.toggleAttribute('data-lens', Boolean(link));
      if (!link) return;
      const rect = link.getBoundingClientRect();
      nav.style.setProperty('--lens-left', (rect.left - nav.getBoundingClientRect().left - 11) + 'px');
      nav.style.setProperty('--lens-width', (rect.width + 22) + 'px');
    }
    const resize = new ResizeObserver(place);
    resize.observe(nav);
    for (const link of links) resize.observe(link);
    const events = ['pointerover', 'pointerleave', 'focusin', 'focusout'];
    for (const event of events) nav.addEventListener(event, place);
    place();
    return () => {
      resize.disconnect();
      for (const event of events) nav.removeEventListener(event, place);
    };
  }, [path, adminHeader]);
  return ref;
}
