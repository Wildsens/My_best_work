export const scales = [1, 2, 3, 4];

export function canScale({ kind, format }) {
  return (kind === 'image' && ['webp', 'jpg', 'png'].includes(format)) ||
    (kind === 'video' && ['mp4', 'webm', 'mkv', 'mov'].includes(format));
}

export function scaleSize(width, height, scale, video = false) {
  const side = n => video ? Math.ceil(n * scale / 2) * 2 : n * scale;
  const w = side(width);
  const h = side(height);
  const valid = scales.includes(scale) && w > 0 && h > 0 && (video
    ? w * h <= 4096 * 2160 && Math.max(w, h) <= 4096
    : w * h <= 32000000 && Math.max(w, h) <= 16384);
  return { width: w, height: h, valid };
}

export function imageWorker(pixels, width, height, signal) {
  signal?.throwIfAborted();
  const worker = new Worker(new URL('./upscale.worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      signal?.removeEventListener('abort', abort);
      if (data.error) reject(new Error(data.error));
      else resolve(data);
    };
    worker.onerror = () => {
      signal?.removeEventListener('abort', abort);
      reject(new Error('Image scaling failed. Try a smaller factor.'));
    };
    worker.postMessage({ pixels, width, height }, [pixels.data.buffer]);
  }).finally(() => worker.terminate());
}
