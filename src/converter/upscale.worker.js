import resize from '@jsquash/resize';

self.onmessage = async ({ data: { pixels, width, height } }) => {
  try {
    // Bound WASM scratch space. Overlap the Lanczos kernel at each strip boundary.
    const factor = height / pixels.height;
    const step = Math.max(1, Math.floor(4000000 / (width * factor)));
    const stride = pixels.width * 4;
    for (let y = 0; y < pixels.height; y += step) {
      const from = Math.max(0, y - 4);
      const end = Math.min(pixels.height, y + step);
      const to = Math.min(pixels.height, end + 4);
      const input = new ImageData(pixels.data.subarray(from * stride, to * stride), pixels.width);
      const strip = await resize(input, {
        width, height: (to - from) * factor, method: 'lanczos3', premultiply: true, linearRGB: true,
      });
      self.postMessage({ strip, top: y * factor, offset: (y - from) * factor, rows: (end - y) * factor }, [strip.data.buffer]);
    }
  } catch {
    self.postMessage({ error: 'Unable to upscale this image. Try a smaller factor.' });
  }
};
