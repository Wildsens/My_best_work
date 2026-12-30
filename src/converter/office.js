import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';

function xmlText(s) {
  return String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const mime = 'application/vnd.openxmlformats-officedocument.';
function rel(type, target) {
  return `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/${type}" Target="${target}"/></Relationships>`;
}

export function writeOffice(content, format) {
  const isText = format === 'docx';
  const type = isText ? 'wordprocessingml.document' : 'spreadsheetml.sheet';
  const main = isText ? 'word/document.xml' : 'xl/workbook.xml';
  const entries = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/${main}" ContentType="${mime}${type}.main+xml"/>
      ${isText ? '' : `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}spreadsheetml.worksheet+xml"/>`}
      </Types>`,
    '_rels/.rels': rel('officeDocument', main),
  };
  if (isText) {
    const lines = content.split(/\r?\n/).map(line => `<w:p><w:r><w:t xml:space="preserve">${xmlText(line)}</w:t></w:r></w:p>`);
    entries[main] = `<w:document xmlns:w="${word}"><w:body>${lines.join('')}<w:sectPr/></w:body></w:document>`;
  } else {
    entries[main] = `<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    entries['xl/_rels/workbook.xml.rels'] = rel('worksheet','worksheets/sheet1.xml');
    const rows = content.map(row => '<row>' + Array.from(row, value =>
      `<c t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`).join('') + '</row>');
    entries['xl/worksheets/sheet1.xml'] = `<worksheet xmlns="${sheet}"><sheetData>${rows.join('')}</sheetData></worksheet>`;
  }
  const files = Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, strToU8(text)]));
  return new Blob([zipSync(files)], { type: mime + type });
}

function xml(bytes) {
  const text = strFromU8(bytes);
  if (/<!DOCTYPE/i.test(text)) throw new Error('Unsupported XML document.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('This document contains invalid XML.');
  return doc;
}
const tags = (el, name) => Array.from(el.getElementsByTagNameNS('*',name));

export async function readOffice(file, ext) {
  const accept = {
    docx: /^word\/document\.xml$/, pptx: /^ppt\/slides\/slide\d+\.xml$/,
    odt: /^content\.xml$/, xlsx: /^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/,
  };
  let budget = 16000000;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter(entry) {
    if (!accept[ext].test(entry.name)) return false;
    budget -= entry.originalSize;
    if (budget < 0) throw new Error('Document too large for local extraction.');
    return true;
  } });
  if (ext === 'xlsx') {
    const data = files['xl/worksheets/sheet1.xml'];
    if (!data) throw new Error('Cannot read the first worksheet.');
    const shared = files['xl/sharedStrings.xml'];
    const strings = shared ? tags(xml(shared),'si').map(s => s.textContent) : [];
    let cells = 0;
    return tags(xml(data),'row').map(row => {
      const values = [];
      for (const c of tags(row,'c')) {
        const letters = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const column = letters ? [...letters].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : values.length;
        if (column >= 16384) throw new Error('Too many columns.');
        const value = tags(c,'v')[0]?.textContent ?? tags(c,'is')[0]?.textContent ?? '';
        values[column] = c.getAttribute('t') === 's' ? strings[Number(value)] ?? '' : value;
      }
      cells += values.length;
      if (cells > 250000) throw new Error('Worksheet too large. Use a smaller sheet.');
      return Array.from(values, v => v ?? '');
    });
  }
  return Object.keys(files).sort((a,b) => a.localeCompare(b,'en',{numeric:true})).map(name =>
    tags(xml(files[name]),'p').map(p => ext === 'odt' ? p.textContent :
      tags(p,'*').map(t => t.localName === 't' ? t.textContent :
        t.localName === 'br' ? '\n' : t.localName === 'tab' ? '\t' : '').join('')
    ).join('\n')).join('\n\n');
}
