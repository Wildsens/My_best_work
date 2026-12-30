import { Zip, ZipPassThrough } from 'fflate';
import { imageWorker, scaleSize } from './converter/upscale.js';

export const formats = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
export const inputs = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp'];

export function size(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 ** 3) return (bytes / 1048576).toFixed(2) + ' MB';
  return (bytes / 1024 ** 3).toFixed(2) + ' GB';
}

export function outputNames(files, format) {
  const used = new Set();
  return files.map(({ name }) => {
    const safe = name.replace(/[\\/:*?"<>|]/g, '_').trim();
    const split = safe.lastIndexOf('.') > 0 ? safe.lastIndexOf('.') : safe.length;
    const base = safe.slice(0, split).replace(/^\.+$/, '') || 'file';
    const suffix = format ? '.' + format : safe.slice(split);
    let result = base + suffix;
    for (let n = 2; used.has(result.toLowerCase()); n++) result = base + '-' + n + suffix;
    used.add(result.toLowerCase());
    return result;
  });
}

export function dimensions(width, height, limit) {
  const scale = limit ? Math.min(1, limit / Math.max(width, height)) : 1;
  return [width, height].map(side => Math.max(1, Math.round(side * scale)));
}

export async function fitImage(encode, quality, maxBytes, signal) {
  let low = 1;
  let high = quality;
  let best;
  while (low <= high) {
    signal?.throwIfAborted();
    const q = high === quality ? high : Math.floor((low + high) / 2);
    const blob = await encode(q);
    if (!blob) throw new Error('Export failed. Choose a smaller size.');
    if (!maxBytes || blob.size <= maxBytes) {
      best = blob;
      low = q + 1;
    } else high = q - 1;
  }
  if (!best) throw new Error('Cannot fit this size. Choose a larger file limit or smaller dimensions.');
  return best;
}

export async function convertImage(file, { format, quality, limit, background, scale = 1, pixelArt, maxKB, ai }, signal, report) {
  const source = URL.createObjectURL(file);
  const img = new Image();
  const canvas = document.createElement('canvas');
  try {
    img.src = source;
    try { await img.decode(); }
    catch { throw new Error('Cannot open this image. Check the file or try another format.'); }
    const sourceSize = dimensions(img.naturalWidth, img.naturalHeight, scale > 1 ? 0 : limit);
    const { width, height, valid } = scaleSize(...sourceSize, scale);
    if (!valid) {
      throw new Error('Output too large. Choose a smaller size.');
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot create this image. Choose a smaller size.');
    if (format === 'jpg') {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    if (scale > 1 && !pixelArt) {
      ctx.drawImage(img, 0, 0);
      const pixels = ctx.getImageData(0, 0, ...sourceSize);
      if (ai) {
        const { aiSession } = await import('./converter/ai.js');
        const session = aiSession(signal);
        try {
          const data = await session.frame(pixels.data, ...sourceSize, scale,
            part => report?.('AI · ' + Math.floor(part * 100) + '%'));
          ctx.putImageData(new ImageData(data, width, height),0,0);
        } finally { session.close(); }
      } else await imageWorker(pixels, width, height, signal, ctx, report);
    } else {
      ctx.imageSmoothingEnabled = !(scale > 1 && pixelArt);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
    }
    const target = format === 'png' ? 0 : (maxKB || 0) * 1024;
    if (target) report?.('Fitting file size…');
    const blob = await fitImage(q => new Promise(resolve => canvas.toBlob(resolve, formats[format], q / 100)),
      quality, target, signal);
    if (blob.type !== formats[format]) throw new Error('This browser cannot export ' + format.toUpperCase() + '. Try PNG or JPG.');
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(source);
    img.removeAttribute('src');
    canvas.width = canvas.height = 0;
  }
}

export async function archive(results, signal, report) {
  const total = results.reduce((sum, item) => sum + item.blob.size, 0);
  if (total > 0xffffffff - 1024 ** 2) throw new Error('ZIP exceeds 4 GB. Download files separately.');
  let done = 0;
  const parts = [];
  const zip = new Zip((error, data) => {
    if (error) throw error;
    parts.push(new Blob([data]));
  });
  const chunk = 4 * 1024 ** 2;
  for (const { name, blob } of results) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    for (let i = 0; i < blob.size || i === 0; i += chunk) {
      signal?.throwIfAborted();
      const bytes = new Uint8Array(await blob.slice(i, i + chunk).arrayBuffer());
      signal?.throwIfAborted();
      entry.push(bytes, i + chunk >= blob.size);
      done += bytes.length;
      if (total) report?.('Packing ZIP ' + Math.floor(done / total * 100) + '%');
    }
  }
  zip.end();
  return new Blob(parts, { type: 'application/zip' });
}

export function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
