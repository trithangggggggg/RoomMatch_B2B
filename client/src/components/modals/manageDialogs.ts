const focusable = 'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]';

export function manageDialogs() {
  const previous = new Map<Element, HTMLElement>();
  const top = () => Array.from(document.querySelectorAll<HTMLElement>('.modal-overlay')).at(-1);
  const viewport = window.visualViewport;
  function resize() {
    const overlay = top();
    if (overlay && viewport) {
      overlay.style.setProperty('--dialog-height', viewport.height + 'px');
      overlay.style.setProperty('--dialog-top', viewport.offsetTop + 'px');
    }
  }
  function sync() {
    for (const [dialog, trigger] of previous) {
      if (!dialog.isConnected) {
        previous.delete(dialog);
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      }
    }
    const dialog = top();
    if (!dialog || previous.has(dialog)) return;
    resize();
    previous.set(dialog, document.activeElement as HTMLElement);
    const panel = dialog.querySelector<HTMLElement>('.modal-content, .contract-modal-shell');
    if (panel && !panel.hasAttribute('role')) {
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', panel.querySelector('h2,h3,h4')?.textContent || 'Trozi');
    }
    if (!dialog.contains(document.activeElement)) dialog.querySelector<HTMLElement>(focusable)?.focus({ preventScroll: true });
  }
  function keyboard(e: KeyboardEvent) {
    if (e.defaultPrevented || document.querySelector('.swal2-container')) return;
    const dialog = top();
    if (!dialog) return;
    if (e.key === 'Escape') {
      dialog.querySelector<HTMLButtonElement>('.close-btn, .modal-close-btn, [aria-label="Đóng"]')?.click();
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(focusable)).filter(el => el.getClientRects().length);
    if (!dialog.contains(document.activeElement) || document.activeElement === (e.shiftKey ? items[0] : items.at(-1))) {
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  }
  const observer = new MutationObserver(sync);
  viewport?.addEventListener('resize', resize);
  viewport?.addEventListener('scroll', resize);
  observer.observe(document.body, { subtree: true, childList: true });
  document.addEventListener('keydown', keyboard);
  return () => {
    viewport?.removeEventListener('resize', resize);
    viewport?.removeEventListener('scroll', resize);
    observer.disconnect();
    document.removeEventListener('keydown', keyboard);
  };
}
