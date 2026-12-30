import { aiSession } from './ai.js';

function timing(info) {
  const [n,d] = (info.avg_frame_rate || '').split('/').map(Number);
  const fps = n/d;
  if (!(fps > 0 && fps <= 240 && info.seconds > 0 && isFinite(info.seconds))) {
    throw new Error('AI needs a video with a known duration and frame rate. Convert to MP4 first.');
  }
  const frames = Number(info.nb_frames) || Math.round(info.seconds * fps);
  if (frames < 1) throw new Error('No video frames found.');
  return { fps, frames };
}

// Bound raw frame memory. Encode each group once, then join the compressed
// video segments losslessly and mux the original audio in one continuous pass.
export async function aiVideo(ff, input, output, info, options, args, report, signal, createSession = aiSession) {
  const { fps, frames } = timing(info);
  const { scale, format } = options;
  const rotated = Math.abs(info.side_data_list?.find(s => s.rotation)?.rotation || 0) % 180 === 90;
  const w = rotated ? info.height : info.width;
  const h = rotated ? info.width : info.height;
  const bytes = w*h*4;
  const group = Math.max(1, Math.floor(80*1024**2/(bytes*scale*scale)));
  const rate = info.avg_frame_rate;
  const session = createSession(signal);
  const segments = [];
  const started = performance.now();
  const manifest = [];
  const raw = 'decoded.rgba', enhanced = 'enhanced.rgba', list = 'segments.txt';
  const run = async (params, message) => {
    signal.throwIfAborted();
    if (await ff.exec(['-hide_banner','-loglevel','error','-protocol_whitelist','file', ...params]) !== 0) {
      throw new Error(message);
    }
  };
  try {
    const videoCodec = args.slice(args.indexOf('-c:v'),args.indexOf('-c:a'));
    const audioCodec = args[args.indexOf('-c:a')+1];
    for (let first=0; first<frames;) {
      const count = Math.min(group,frames-first);
      await run(['-ss',(first/fps).toFixed(8),'-i',input,'-map','0:v:0','-an',
        '-vf','fps='+rate,'-frames:v',String(count),'-pix_fmt','rgba','-f','rawvideo',raw],
        'Cannot decode video for AI. Try an MP4 file.');
      const src = await ff.open(raw,'r');
      const dest = await ff.open(enhanced,'w');
      let taken = 0;
      try {
        for (; taken<count; taken++) {
          const pixels = await ff.read(src, bytes);
          if (pixels.length !== bytes) break;
          const number = first+taken;
          const show = part => {
            const done = number + part;
            const elapsed = (performance.now()-started)/1000;
            const left = done ? Math.ceil(elapsed * (frames-done) / done) : 0;
            const estimate = elapsed >= 2 && done >= 2 && left > 1
              ? 'About ' + (left >= 60 ? Math.ceil(left/60) + ' min' : left + ' sec') + ' left for this clip' : '';
            report('AI · ' + (number+1) + '/' + frames + ' · ' + Math.floor(done*98/frames) + '%', estimate);
          };
          show(0);
          const result = await session.frame(pixels,w,h,scale,show);
          if (await ff.write(dest,new Uint8Array(result.buffer)) !== bytes*scale*scale) {
            throw new Error('Could not write the enhanced frame.');
          }
        }
      } finally {
        if (ff.loaded) await Promise.allSettled([ff.close(src), ff.close(dest)]);
      }
      await ff.deleteFile(raw);
      if (!taken) throw new Error('Video timing changed. Convert to a constant frame rate MP4 first.');
      const name = 'segment-' + segments.length + '.mkv';
      segments.push(name);
      await run(['-f','rawvideo','-pixel_format','rgba','-video_size',w*scale+'x'+h*scale,
        '-framerate',rate,'-i',enhanced,'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2',
        ...videoCodec,'-pix_fmt','yuv420p','-threads','1','-an',name],
        'Cannot encode enhanced video. Try a lower scale.');
      await ff.deleteFile(enhanced);
      manifest.push('file ' + name, 'duration ' + (taken/fps).toFixed(8));
      first += taken;
    }
    report('Finishing video · 99%');
    await ff.writeFile(list,new TextEncoder().encode(manifest.join('\n')+'\n'));
    await run(['-f','concat','-i',list,'-i',input,'-map','0:v:0','-map','1:a:0?','-c:v','copy',
      '-c:a',audioCodec,'-ac','2','-b:a','160k','-map_metadata','-1',output],
      'Could not join AI video and audio. Try another format than ' + format.toUpperCase() + '.');
  } finally {
    session.close();
    if (ff.loaded) await Promise.allSettled([raw, enhanced, list, ...segments].map(name => ff.deleteFile(name)));
  }
}
