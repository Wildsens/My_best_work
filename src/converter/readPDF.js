import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;

export async function readPDF(file, format, signal) {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = getDocument({ data, useSystemFonts: true, useWasm: false, isEvalSupported: false });
  try {
    const doc = await task.promise;
    if (format === 'png' || format === 'jpg') {
      const page = await doc.getPage(1);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 4096 / Math.max(size.width, size.height)) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, format === 'jpg' ? 'image/jpeg' : 'image/png', .92));
      if (!blob) throw new Error('Could not render this page.');
      return blob;
    }
    if (doc.numPages > 200) throw new Error('Choose a PDF with up to 200 pages.');
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      pages.push(items.filter(item => item.str != null).map(item => item.str + (item.hasEOL ? '\n' : '')).join(''));
      page.cleanup();
    }
    return pages.join('\n\n');
  } finally {
    await task.destroy();
  }
}
