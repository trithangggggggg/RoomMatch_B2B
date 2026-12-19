import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';

export type DraftDocument = {
  documentStyle: 'classic' | 'modern' | 'minimal';
  documentTitle: string;
  customTerms: string;
  documentPages: string[];
};

export function newDocument(): DraftDocument {
  return { documentStyle: 'classic', documentTitle: 'Hợp đồng thuê phòng trọ', customTerms: '', documentPages: [] };
}

// Render locally. The original PDF, scripts, hyperlinks and embedded files never reach the server.
export async function readAgreement(file: File) {
  if (file.size > 5 * 1024 * 1024 || !file.name.toLowerCase().endsWith('.pdf'))
    throw new Error('Chọn PDF tối đa 5 MB.');
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), stopAtErrors: true, maxImageSize: 16000000 });
  try {
    const doc = await task.promise;
    if (doc.numPages < 1 || doc.numPages > 8) throw new RangeError('Tài liệu cần từ 1 đến 8 trang.');
    const images: string[] = [];
    let total = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1650 / Math.max(width, height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      if (Math.min(canvas.width, canvas.height) < 100) throw new RangeError('Tỉ lệ trang không hợp lệ.');
      await page.render({ canvas, viewport, background: 'white' }).promise;
      const jpeg = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
      total += jpeg.length;
      if (jpeg.length > 2000000 || total > 7000000) throw new RangeError('Trang ảnh quá lớn. Hãy giảm dung lượng PDF.');
      images.push(jpeg);
      page.cleanup();
      canvas.width = canvas.height = 0;
    }
    return images;
  } catch (err) {
    if (err instanceof RangeError) throw err;
    throw new Error('Không đọc được tệp. Chọn PDF hợp lệ, không đặt mật khẩu.');
  } finally {
    await task.destroy();
  }
}
