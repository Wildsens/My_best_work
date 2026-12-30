import { convertImage, inputs, archive, outputNames } from '../convertImages.js';
import { canScale } from './upscale.js';

const documents = ['txt','md','markdown','log','docx','odt','pptx','pdf','xml','yaml','yml','srt','vtt','html','htm','css','js','rtf'];
export const audioFormats = ['mp3','wav','m4a','flac','ogg','opus','aac'];
export const videoFormats = ['mp4','webm','mov','mkv','gif'];
const extensions = {
  image: [...inputs,'svg','jfif','ico','apng','heic','heif'],
  video: [...videoFormats,'avi','m4v','flv','mpeg','mpg','wmv','ts','mts','m2ts','3gp','ogv','vob'],
  audio: [...audioFormats,'aif','aiff','wma','weba','oga','caf','amr','alac','ac3'],
  document: documents,
  table: ['xlsx','csv','tsv','json'],
};
export const kinds = {
  video: 'Video', audio: 'Audio', image: 'Images', document: 'Documents', table: 'Tables', other: 'Any file',
};
export const examples = { video: 'video.mov', audio: 'track.wav', image: 'image.png', document: 'document.docx', table: 'data.csv', other: 'file.bin' };
export function extension(name) {
  return name.includes('.') ? name.split('.').pop().toLowerCase() : '';
}
export function kindOf(name) {
  return Object.keys(extensions).find(k => extensions[k].includes(extension(name))) ?? 'other';
}
export function outputs(name) {
  const ext = extension(name);
  const groups = {
    video: [...videoFormats,...audioFormats],
    audio: audioFormats,
    image: ['webp','jpg','png','pdf', ...(ext === 'gif' ? ['mp4','webm'] : [])],
    document: ['pdf','txt','docx','html', ...(ext === 'pdf' ? ['png','jpg'] : [])],
    table: ['xlsx','csv','tsv','json','txt'],
    other: [],
  };
  const kind = kindOf(name);
  const options = groups[kind].filter(o => o !== ext || ['image','audio','video'].includes(kind));
  if (ext === 'b64' || ext === 'gz') options.unshift('unpack');
  return [...options, 'zip', 'gz', 'b64'];
}
export const labels = { webp: 'WebP', webm: 'WebM', b64: 'Base64', gz: 'GZIP', unpack: 'Restore file' };
export const label = format => labels[format] ?? format.toUpperCase();
export const limits = { files: 100, fileGB: 1, batchGB: 2, documentMB: 50 };
export function checkFile(file, count, bytes) {
  if (!file.size) return 'Empty files skipped.';
  if (file.size > limits.fileGB * 1024 ** 3) return 'Skipped files over ' + limits.fileGB + ' GB.';
  if (count >= limits.files) return 'Skipped extra files. Choose up to ' + limits.files + ' at a time.';
  if (bytes + file.size > limits.batchGB * 1024 ** 3) return 'Skipped files that would exceed the ' + limits.batchGB + ' GB batch limit.';
}

export function optionsFor(name) {
  const kind = kindOf(name);
  return { kind, format: outputs(name)[0], height: 0, bitrate: 192, compression: 'balanced', quality: 85, maxKB: 0, limit: 0, background: '#ffffff', scale: 1, pixelArt: false };
}

export function resultNames(items) {
  const names = items.map(({file, settings}) => {
    const { format, scale } = settings;
    const base = file.name.replace(/\.[^.]+$/, '') || 'file';
    if (canScale(settings) && scale > 1) return base + (settings.ai ? '-ai-' : '-') + scale + 'x.' + format;
    if (format === 'unpack') return base;
    return (['zip','gz','b64'].includes(format) ? file.name : base) + '.' + format;
  });
  return outputNames(names.map(name => ({name})));
}

async function binary(file, format, signal, report) {
  if (format === 'zip') return archive([{ name: outputNames([file])[0], blob: file }], signal, report);
  if (format === 'b64' || (format === 'unpack' && extension(file.name) === 'b64')) {
    const chunks = [];
    const step = 3 * 1024 ** 2;
    let tail = '';
    for (let i = 0; i < file.size; i += step) {
      signal.throwIfAborted();
      const part = file.slice(i, i + step);
      if (format === 'b64') {
        const bytes = new Uint8Array(await part.arrayBuffer());
        if (bytes.toBase64) chunks.push(new Blob([bytes.toBase64()]));
        else {
          const segments = [];
          for (let j = 0; j < bytes.length; j += 24576) segments.push(btoa(String.fromCharCode(...bytes.subarray(j, j + 24576))));
          chunks.push(new Blob(segments));
        }
      } else {
        const text = tail + (await part.text()).replace(/\s/g,'');
        const cut = i + step >= file.size ? text.length : text.length - text.length % 4;
        tail = text.slice(cut);
        const data = text.slice(0, cut);
        chunks.push(new Blob([Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data), c => c.charCodeAt(0))]));
      }
      report?.(Math.floor((i + part.size) / file.size * 100) + '%');
    }
    return new Blob(chunks, {type:format === 'b64' ? 'text/plain' : 'application/octet-stream'});
  }
  const gzip = format === 'gz';
  const stream = gzip ? new CompressionStream('gzip') : new DecompressionStream('gzip');
  let consumed = 0;
  let length = 0;
  const input = file.stream().pipeThrough(new TransformStream({
    transform(chunk, controller) {
      consumed += chunk.length;
      report?.(Math.min(99, Math.floor(consumed / file.size * 100)) + '%');
      controller.enqueue(chunk);
    }
  }), { signal });
  const output = input.pipeThrough(stream).pipeThrough(new TransformStream({
    transform(chunk, controller) {
      if ((length += chunk.length) > 1024 ** 3) throw new Error('Output exceeds 1 GB.');
      controller.enqueue(chunk);
    }
  }), { signal });
  return new Response(output, {headers:{'Content-Type': gzip ? 'application/gzip' : 'application/octet-stream'}}).blob();
}

export async function convertFile({file, settings}, batch, report) {
  const { kind, format } = settings;
  const { signal } = batch.controller;
  const ext = extension(file.name);
  if (['zip','gz','b64','unpack'].includes(format)) return { blob: await binary(file, format, signal, report) };
  if (kind === 'video' || kind === 'audio' || (ext === 'gif' && ['mp4','webm'].includes(format))) {
    const { createMediaSession } = await import('./mediaBrowser.js');
    signal.throwIfAborted();
    batch.media ??= createMediaSession();
    return batch.media.run(file, canScale(settings) ? settings : { ...settings, scale: 1 }, report, signal);
  }
  if (kind === 'image') {
    if (canScale(settings) && settings.scale > 1) report('Upscaling ' + settings.scale + '×…');
    const result = await convertImage(file, format === 'pdf' ? { ...settings, format: 'png', scale: 1 } : settings, signal, report);
    if (format === 'pdf') result.blob = await (await import('./pdf.js')).toPDF(result.blob);
    return result;
  }
  if (file.size > limits.documentMB * 1024 ** 2) throw new Error('Choose a document or table up to ' + limits.documentMB + ' MB.');
  if (kind === 'table' && format !== 'txt') {
    return { blob: await (await import('./data.js')).table(file, ext, format) };
  }
  let text;
  if (ext === 'pdf') {
    text = await (await import('./readPDF.js')).readPDF(file, format, signal);
    if (text instanceof Blob) return { blob: text };
  } else if (ext === 'xlsx') {
    const rows = await (await import('./office.js')).readOffice(file, ext);
    text = rows.map(r => r.join('\t')).join('\n');
  } else if (['docx','pptx','odt'].includes(ext)) {
    text = await (await import('./office.js')).readOffice(file, ext);
  } else {
    text = await file.text();
  }
  if (!text.trim()) throw new Error('No readable text. Scanned pages need OCR.');
  if (format === 'pdf') return { blob: await (await import('./pdf.js')).toPDF(text) };
  if (format === 'docx') return { blob: (await import('./office.js')).writeOffice(text, format) };
  if (format === 'html') {
    const safe = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return { blob: new Blob(['<!doctype html><meta charset="utf-8"><title>Document</title><pre style="white-space:pre-wrap">',safe,'</pre>'],{type:'text/html'}) };
  }
  return { blob: new Blob([text],{type:'text/plain'}) };
}
