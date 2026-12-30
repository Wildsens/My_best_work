import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { table } from '../src/converter/data.js';
import { convertFile, optionsFor, outputs, resultNames } from '../src/converter/files.js';
import { mediaSession } from '../src/converter/media.js';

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
  const bytes = Uint8Array.from({length:106243},(_,i) => i % 256);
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
    const blob = await worker.run(file,{ format:'flac' },()=>{}, new AbortController().signal);
    assert.equal(await blob.slice(0,4).text(), 'fLaC');
  } finally { worker.close(); }
});
