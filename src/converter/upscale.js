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
    : w * h <= 64000000 && Math.max(w, h) <= 16384);
  return { width: w, height: h, valid };
}

export function imageWorker(pixels, width, height, signal, ctx, report) {
  signal?.throwIfAborted();
  const worker = new Worker(new URL('./upscale.worker.js', import.meta.url), { type: 'module' });
  let abort;
  return new Promise((resolve, reject) => {
    abort = () => reject(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.error) return reject(new Error(data.error));
      try {
        const { strip, top, offset, rows } = data;
        ctx.putImageData(strip, 0, top - offset, 0, offset, width, rows);
        if (top + rows === height) resolve();
        else report?.('Upscaling ' + Math.floor((top + rows) * 100 / height) + '%');
      } catch (error) { reject(error); }
    };
    worker.onerror = () => {
      reject(new Error('Image scaling failed. Try a smaller factor.'));
    };
    worker.postMessage({ pixels, width, height }, [pixels.data.buffer]);
  }).finally(() => {
    signal?.removeEventListener('abort', abort);
    worker.terminate();
  });
}
