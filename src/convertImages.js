import { zipSync } from 'fflate';
import { imageWorker, scaleSize } from './converter/upscale.js';

export const formats = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
export const inputs = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp'];

export function size(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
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

export async function convertImage(file, { format, quality, limit, background, scale = 1, pixelArt }, signal) {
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
      ctx.putImageData(await imageWorker(pixels, width, height, signal), 0, 0);
    } else {
      ctx.imageSmoothingEnabled = !(scale > 1 && pixelArt);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, formats[format], quality / 100));
    if (!blob) throw new Error('Export failed. Choose a smaller size.');
    if (blob.type !== formats[format]) throw new Error('This browser cannot export ' + format.toUpperCase() + '. Try PNG or JPG.');
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(source);
    img.removeAttribute('src');
    canvas.width = canvas.height = 0;
  }
}

export async function archive(results) {
  const entries = Object.create(null);
  for (const { name, blob } of results) {
    entries[name] = new Uint8Array(await blob.arrayBuffer());
  }
  // Media is already compressed. Store it without a second compression pass.
  return new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' });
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
