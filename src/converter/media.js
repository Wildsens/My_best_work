import { FFmpeg } from '@ffmpeg/ffmpeg';
import { scaleSize } from './upscale.js';

export const audio = {
  mp3: ['libmp3lame', 'audio/mpeg'], wav: ['pcm_s16le', 'audio/wav'],
  m4a: ['aac', 'audio/mp4'], flac: ['flac', 'audio/flac'],
  ogg: ['libvorbis', 'audio/ogg'], opus: ['libopus', 'audio/ogg'],
  aac: ['aac', 'audio/aac']
};
const video = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', gif: 'image/gif' };

export function mediaArgs({ format, height, bitrate, scale = 1, pixelArt }) {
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
  const codec = format === 'webm'
    ? ['-c:v','libvpx','-deadline','realtime','-cpu-used','6','-crf','15','-b:v',scale > 1 ? '8000k' : '2500k','-c:a','libopus']
    : ['-c:v','libx264','-preset','ultrafast','-crf',scale > 1 ? '18' : '23','-c:a','aac'];
  return ['-map','0:v:0','-map','0:a:0?','-vf',resize + 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    ...codec,'-pix_fmt','yuv420p','-ac','2','-b:a','160k','-threads','1'];
}

async function videoSize(ff, input) {
  const path = 'dimensions.json';
  const status = await ff.ffprobe(['-v','error','-protocol_whitelist','file','-select_streams','v:0',
    '-show_entries','stream=width,height','-of','json','-o',path,input]);
  if (status !== 0) throw new Error('Could not read the video dimensions.');
  const { streams } = JSON.parse(await ff.readFile(path, 'utf8'));
  await ff.deleteFile(path);
  if (!streams?.[0]?.width) throw new Error('No readable video track.');
  return streams[0];
}

export function mediaSession() {
  const ff = new FFmpeg();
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
      const input = 'input.' + file.name.split('.').pop().toLowerCase();
      const output = 'output.' + format;
      let last = -1;
      const progress = ({ progress }) => {
        const percent = Math.min(99, Math.floor(progress * 100));
        if (percent > last) { last = percent; report(percent + '%'); }
      };
      ff.on('progress', progress);
      try {
        report('Reading media…');
        const bytes = new Uint8Array(await file.arrayBuffer());
        signal.throwIfAborted();
        await ff.writeFile(input, bytes);
        const upscale = options.scale > 1 && video[format] && format !== 'gif';
        if (upscale) {
          const { width, height } = await videoSize(ff, input);
          if (!scaleSize(width, height, options.scale, true).valid) {
            throw new Error('Video exceeds the 4K limit. Choose a smaller factor.');
          }
          report('Upscaling ' + options.scale + '×…');
        }
        const status = await ff.exec(['-hide_banner', '-protocol_whitelist', 'file', '-i', input,
          ...mediaArgs(options), '-map_metadata','-1', output]);
        if (status !== 0) throw new Error(audio[format]
          ? 'No readable audio track. Try another source or audio format.'
          : 'Cannot encode this video. Try a smaller resolution or another format.');
        const data = await ff.readFile(output);
        if (!data.length) throw new Error('This conversion produced no data.');
        const blob = new Blob([data], { type: video[format] ?? audio[format][1] });
        if (upscale) return { blob, ...await videoSize(ff, output) };
        return { blob };
      } finally {
        ff.off('progress', progress);
        if (ff.loaded) await Promise.allSettled([ff.deleteFile(input), ff.deleteFile(output)]);
      }
    }
  };
}
