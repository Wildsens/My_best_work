import { FFmpeg } from '@ffmpeg/ffmpeg';
import { scaleSize } from './upscale.js';

export const audio = {
  mp3: ['libmp3lame', 'audio/mpeg'], wav: ['pcm_s16le', 'audio/wav'],
  m4a: ['aac', 'audio/mp4'], flac: ['flac', 'audio/flac'],
  ogg: ['libvorbis', 'audio/ogg'], opus: ['libopus', 'audio/ogg'],
  aac: ['aac', 'audio/aac']
};
const video = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', gif: 'image/gif' };

export function mediaArgs({ format, height, bitrate, scale = 1, pixelArt, compression = 'balanced' }) {
  if (audio[format]) {
    const codec = audio[format][0];
    const lossy = !['wav','flac'].includes(format);
    return ['-map', '0:a:0', '-vn', '-c:a', codec,
      ...(lossy ? ['-ac', '2', '-ar', '48000', '-b:a', bitrate + 'k'] : [])];
  }
  if (format === 'gif') return ['-map','0:v:0','-an','-t','12','-vf',"fps=12,scale='min(640,iw)':-2:flags=lanczos",'-loop','0'];
  const resize = scale > 1
    ? `scale=iw*${scale}:ih*${scale}:flags=${pixelArt ? 'neighbor' : 'lanczos'},`
    : height ? "scale=-2:'min(" + height + ",ih)':force_divisible_by=2," : '';
  const [crf, vp8, kbps] = {
    compact: ['29', '30', 1200],
    balanced: [scale > 1 ? '18' : '23', '15', 2500],
    high: ['16', '8', 6000],
  }[compression];
  const codec = format === 'webm'
    ? ['-c:v','libvpx','-deadline','realtime','-cpu-used','6','-crf',vp8,'-b:v',kbps * (scale > 1 ? 3 : 1) + 'k','-c:a','libopus']
    : ['-c:v','libx264','-preset','ultrafast','-crf',crf,'-c:a','aac'];
  return ['-map','0:v:0','-map','0:a:0?','-vf',resize + 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    ...codec,'-pix_fmt','yuv420p','-ac','2','-b:a','160k','-threads','1'];
}

async function videoSize(ff, input) {
  const path = 'dimensions.json';
  const status = await ff.ffprobe(['-v','error','-protocol_whitelist','file','-select_streams','v:0',
    '-show_entries','stream=width,height,avg_frame_rate,nb_frames,duration:stream_side_data=rotation:format=duration','-of','json','-o',path,input]);
  if (status !== 0) throw new Error('Could not read the video dimensions.');
  const { streams, format } = JSON.parse(await ff.readFile(path, 'utf8'));
  await ff.deleteFile(path);
  if (!streams?.[0]?.width) throw new Error('No readable video track.');
  return { ...streams[0], seconds: Number(streams[0].duration || format?.duration) };
}

// Keep the encoder's output in MEMFS, but avoid another full-size JS buffer.
async function readOutput(ff, path, type, signal) {
  const fd = await ff.open(path, 'r');
  const chunks = [];
  try {
    while (true) {
      signal.throwIfAborted();
      const data = await ff.read(fd, 4 * 1024 ** 2);
      if (!data.length) break;
      chunks.push(new Blob([data]));
    }
  } finally {
    if (ff.loaded) await ff.close(fd);
  }
  if (!chunks.length) throw new Error('This conversion produced no data.');
  return new Blob(chunks, { type });
}

export function mediaSession() {
  const ff = new FFmpeg();
  let directory = false;
  return {
    close() { ff.terminate(); },
    async run(file, options, report, signal, urls) {
      const { format } = options;
      if (!ff.loaded) {
        report('Loading media engine…');
        try { await ff.load(urls); }
        catch { throw new Error('Media engine could not start. Check your connection and retry.'); }
      }
      signal.throwIfAborted();
      const name = 'input.' + file.name.split('.').pop().toLowerCase();
      let input = name;
      let mounted = false;
      const output = 'output.' + format;
      let last = -1;
      const progress = ({ progress }) => {
        const percent = Math.min(99, Math.floor(progress * 100));
        if (percent > last) { last = percent; report(percent + '%'); }
      };
      ff.on('progress', progress);
      try {
        report('Reading media…');
        // WORKERFS reads slices of the original Blob on demand via FileReaderSync.
        if (typeof window !== 'undefined') {
          if (!directory) directory = await ff.createDir('/source');
          mounted = await ff.mount('WORKERFS', { blobs: [{ name, data: file }] }, '/source');
        }
        if (mounted) input = '/source/' + name;
        else {
          if (typeof window !== 'undefined' && file.size > 128 * 1024 ** 2) {
            throw new Error('This browser cannot read large media directly. Try a smaller file or another browser.');
          }
          const bytes = new Uint8Array(await file.arrayBuffer());
          signal.throwIfAborted();
          await ff.writeFile(input, bytes);
        }
        const upscale = options.scale > 1 && video[format] && format !== 'gif';
        const info = upscale && await videoSize(ff, input);
        if (upscale) {
          const { width, height } = info;
          if (!scaleSize(width, height, options.scale, true).valid) {
            throw new Error('Video exceeds the 4K limit. Choose a smaller factor.');
          }
          report('Upscaling ' + options.scale + '×…');
        }
        let status = 0;
        if (upscale && options.ai) {
          ff.off('progress',progress);
          const { aiVideo } = await import('./aiVideo.js');
          await aiVideo(ff, input, output, info, options, mediaArgs(options), report, signal);
        } else {
          status = await ff.exec(['-hide_banner', '-protocol_whitelist', 'file', '-i', input,
            ...mediaArgs(options), '-map_metadata','-1', output]);
        }
        if (status !== 0) throw new Error(audio[format]
          ? 'No readable audio track. Try another source or audio format.'
          : 'Cannot encode this video. Try a smaller resolution or another format.');
        report('Preparing download…');
        const blob = await readOutput(ff, output, video[format] ?? audio[format][1], signal);
        if (upscale) {
          const {width,height} = await videoSize(ff, output);
          return { blob, width, height };
        }
        return { blob };
      } finally {
        ff.off('progress', progress);
        if (ff.loaded) await Promise.allSettled([
          mounted ? ff.unmount('/source') : ff.deleteFile(input), ff.deleteFile(output)
        ]);
      }
    }
  };
}
