import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { mediaSession } from './media.js';

export function createMediaSession() {
  const session = mediaSession();
  const urls = { coreURL: new URL(coreURL, location.href).href, wasmURL: new URL(wasmURL, location.href).href };
  return { close: session.close, run: (...args) => session.run(...args, urls) };
}
