// One worker per conversion, kept warm for the full video.
export function aiSession(signal) {
  signal.throwIfAborted();
  const worker = new Worker(new URL('./neural.worker.js', import.meta.url), { type:'module' });
  let pending;
  function abort() {
    worker.terminate();
    pending?.(signal.reason);
  }
  signal.addEventListener('abort', abort, { once:true });
  return {
    frame(pixels, width, height, scale, progress) {
      signal.throwIfAborted();
      return new Promise((resolve, reject) => {
        pending = reject;
        worker.onerror = () => reject(new Error('Could not load the AI model. Refresh and try again.'));
        worker.onmessage = ({ data }) => {
          if (data.error) reject(new Error(data.error));
          else if (data.output) resolve(data.output);
          else progress?.(data.fraction);
        };
        worker.postMessage({pixels, width, height, scale}, [pixels.buffer]);
      }).finally(() => { pending = null; });
    },
    close() {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    }
  };
}
