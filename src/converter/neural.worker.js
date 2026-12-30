import source from './Anime4K_Upscale_CNN_x2_S.glsl?raw';
import { readNetwork, cpuPass, enhance } from './neural.js';
import { gpuPass } from './neuralGPU.js';

const model = readNetwork(source);
let gpu;
try { gpu = gpuPass(model); } catch { /* Software inference uses the same weights. */ }
function pass(data, w, h) {
  if (gpu) {
    try { return gpu(data, w, h); } catch { gpu = null; }
  }
  return cpuPass(model, data, w, h);
}

self.onmessage = ({ data: { pixels, width, height, scale } }) => {
  try {
    const output = enhance(pass, pixels, width, height, scale, fraction => {
      if (fraction < 1) self.postMessage({ fraction });
    });
    self.postMessage({ output }, [output.buffer]);
  } catch {
    self.postMessage({ error: 'AI could not process this frame. Try a smaller scale.' });
  }
};
