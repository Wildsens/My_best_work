import resize from '@jsquash/resize';

self.onmessage = async ({ data: { pixels, width, height } }) => {
  try {
    const output = await resize(pixels, {
      width, height, method: 'lanczos3', premultiply: true, linearRGB: true,
    });
    self.postMessage(output, [output.data.buffer]);
  } catch {
    self.postMessage({ error: 'Unable to upscale this image. Try a smaller factor.' });
  }
};
