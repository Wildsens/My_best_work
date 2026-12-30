import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { table } from '../src/converter/data.js';
import { checkFile, convertFile, optionsFor, outputs, resultNames } from '../src/converter/files.js';
import { mediaArgs, mediaSession } from '../src/converter/media.js';
import { canScale, scaleSize } from '../src/converter/upscale.js';

test('upscaling respects image and video limits, orientation and even video dimensions', () => {
  assert.deepEqual(scaleSize(1092,835,4), {width:4368, height:3340, valid:true});
  assert.deepEqual(scaleSize(301,501,3,true), {width:904, height:1504, valid:true});
  assert.equal(scaleSize(2160,3840,2,true).valid, false);
  assert.equal(scaleSize(1080,1920,2,true).valid, true);
  assert.equal(scaleSize(2184,1670,4).valid, true);
  assert.equal(scaleSize(2000,2000,4).valid, true);
  assert.equal(scaleSize(2000,2001,4).valid, false);
  assert.equal(scaleSize(50,50,5).valid, false);
});

test('file, count and total limits are inclusive and checked separately', () => {
  const GB = 1024 ** 3;
  assert.equal(checkFile({size:GB},99,GB), undefined);
  assert.match(checkFile({size:GB+1},0,0), /1 GB/);
  assert.match(checkFile({size:1},100,0), /100/);
  assert.match(checkFile({size:GB},2,GB+1), /2 GB/);
  assert.match(checkFile({size:0},0,0), /Empty/);
});

test('compact and high quality presets adjust H.264 and VP8 compression', () => {
  for (const format of ['mp4','webm']) {
    const crf = compression => {
      const args = mediaArgs({format,compression,height:1440});
      assert.match(args.join(' '),/min\(1440,ih\)/);
      return Number(args[args.indexOf('-crf')+1]);
    };
    assert.ok(crf('compact') > crf('balanced'));
    assert.ok(crf('balanced') > crf('high'));
  }
});

test('upscale filenames and filters match the selected output', () => {
  const clip = item(new File(['source'],'clip.mov'),'mp4');
  clip.settings.scale = 2;
  assert.equal(canScale(clip.settings),true);
  assert.deepEqual(resultNames([clip,clip]), ['clip-2x.mp4','clip-2x-2.mp4']);
  assert.match(mediaArgs(clip.settings).join(' '), /scale=iw\*2:ih\*2:flags=lanczos/);
  assert.match(mediaArgs({...clip.settings,pixelArt:true}).join(' '), /flags=neighbor/);
  clip.settings.format = 'mp3';
  assert.equal(canScale(clip.settings),false);
  assert.deepEqual(resultNames([clip]),['clip.mp3']);
  assert.ok(!mediaArgs(clip.settings).includes('-vf'));
});

function item(file, format) {
  return { file, settings: { ...optionsFor(file.name), format } };
}

test('mixed files keep distinct output names and supported formats', () => {
  const files = [['A.wav','mp3'], ['a.mov','mp3'], ['a.txt','pdf'], ['.config','gz']];
  const batch = files.map(([name, format]) => item(new File(['a'],name), format));
  for (const [name,format] of files) assert.ok(outputs(name).includes(format));
  assert.deepEqual(resultNames(batch), ['A.mp3','a-2.mp3','a.pdf','.config.gz']);
  assert.deepEqual(outputs('unknown.ext'), ['zip','gz','b64']);
});

test('CSV with mixed newlines, quoted text and Cyrillic retains cell boundaries', async () => {
  const csv = new File(['city,count\n"Kyiv, Київ",42\nLondon,17\r\n'],'rows.csv');
  const json = await table(csv,'csv','json');
  assert.deepEqual(JSON.parse(await json.text()), [{city:'Kyiv, Київ',count:'42'},{city:'London',count:'17'}]);
  const xlsx = await table(csv,'csv','xlsx');
  const files = unzipSync(new Uint8Array(await xlsx.arrayBuffer()));
  assert.match(strFromU8(files['xl/worksheets/sheet1.xml']), />17<\/t>/);
});

test('GZIP and Base64 restore arbitrary bytes across chunk boundaries', async () => {
  const bytes = new Uint8Array(3 * 1024 ** 2 + 17);
  for (let i=0; i<bytes.length; i++) bytes[i] = i % 256;
  const batch = {controller:new AbortController()};
  const file = new File([bytes], 'file.bin');
  for (const format of ['gz','b64']) {
    const { blob } = await convertFile(item(file,format),batch);
    const restored = await convertFile(item(new File([blob],'file.bin.' + format),'unpack'),batch);
    assert.deepEqual(new Uint8Array(await restored.blob.arrayBuffer()),bytes);
  }
});

test('media worker transcodes a short silent WAV to FLAC', async () => {
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(8036,4); header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16); header.writeUInt16LE(1,20); header.writeUInt16LE(1,22);
  header.writeUInt32LE(8000,24); header.writeUInt32LE(16000,28);
  header.writeUInt16LE(2,32); header.writeUInt16LE(16,34);
  header.write('data',36); header.writeUInt32LE(8000,40);
  const file = new File([header,Buffer.alloc(8000)],'silence.wav');
  const worker = mediaSession();
  try {
    const { blob } = await worker.run(file,{ format:'flac' },()=>{}, new AbortController().signal);
    assert.equal(await blob.slice(0,4).text(), 'fLaC');
  } finally { worker.close(); }
});
