import { PDFDocument } from 'pdf-lib';
import fontURL from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';

export async function toPDF(content) {
  const doc = await PDFDocument.create();
  if (typeof content !== 'string') {
    const img = await doc.embedPng(await content.arrayBuffer());
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  } else {
    if (content.length > 150000) throw new Error('Choose a shorter document for PDF export.');
    const { default: fontkit } = await import('@pdf-lib/fontkit');
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(await (await fetch(fontURL)).arrayBuffer(), { subset: true });
    const widths = new Map();
    let page, y = 0;
    function draw(line) {
      if (y < 45) {
        if (doc.getPageCount() >= 120) throw new Error('PDF export supports up to 120 pages.');
        page = doc.addPage([595,842]);
        y = 787;
      }
      page.drawText(line, { x: 42, y, font, size: 11 });
      y -= 16;
    }
    for (const paragraph of content.replaceAll('\t','    ').split(/\r?\n/)) {
      let line = '', width = 0;
      for (const char of paragraph) {
        if (!widths.has(char)) widths.set(char, font.widthOfTextAtSize(char, 11));
        if (width + widths.get(char) > 509) {
          draw(line);
          width = 0;
          line = '';
        }
        line += char;
        width += widths.get(char);
      }
      draw(line);
    }
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
