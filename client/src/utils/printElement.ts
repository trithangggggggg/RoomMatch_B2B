/**
 * Prints a specific DOM element inside a temporary hidden iframe so the live
 * React root, event listeners, WebSocket connections, and unsaved form state
 * are never destroyed or reloaded.
 */
export function printElement(element: HTMLElement | null, title = 'Hợp đồng thuê phòng Trozi'): void {
  if (!element) return;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title></title>
  <style>
    body { font-family: 'Times New Roman', Times, serif; color: #111827; margin: 20px; line-height: 1.5; }
    .contract-paper p { margin: 0; }
    table { border-collapse: collapse; width: 100%; }
    th, td { padding: 6px 8px; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body></body>
</html>`);
  doc.close();
  doc.title = title;
  doc.body.appendChild(doc.importNode(element, true));

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  void Promise.allSettled(Array.from(doc.images, image => image.decode())).then(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(cleanup, 1000);
  });
}
