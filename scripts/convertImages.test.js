import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { archive, dimensions, fitImage, outputNames, size } from '../src/convertImages.js';

test('max file size respects quality ceiling and rejects impossible targets', async () => {
  const encode = quality => ({size:quality*10});
  assert.equal((await fitImage(encode,85,451)).size,450);
  assert.equal((await fitImage(encode,85,1000)).size,850);
  await assert.rejects(fitImage(encode,85,9), /Cannot fit/);
  assert.equal(size(1024 ** 3),'1.00 GB');
});

test('multi-chunk archives preserve contents and honor cancellation', async () => {
  const bytes = new Uint8Array(4*1024**2 + 31);
  bytes[bytes.length-1] = 99;
  const files = [{name:'large.bin', blob:new Blob([bytes])}];
  const zip = await archive(files);
  assert.deepEqual(unzipSync(new Uint8Array(await zip.arrayBuffer()))['large.bin'],bytes);
  const controller = new AbortController();
  await assert.rejects(archive(files,controller.signal,() => controller.abort()), {name:'AbortError'});
});

test('resize keeps orientation, avoids enlarging and never rounds a side to zero', () => {
  assert.deepEqual(dimensions(1200, 800, 512), [512, 341]);
  assert.deepEqual(dimensions(800, 1200, 512), [341, 512]);
  assert.deepEqual(dimensions(64, 100, 512), [64, 100]);
  assert.deepEqual(dimensions(1024, 1, 256), [256, 1]);
  assert.deepEqual(dimensions(1920, 1080, 0), [1920, 1080]);
});

test('different inputs with the same stem get distinct flat ZIP entries', async () => {
  const files = ['Art.png', 'art.webp', 'art-2.jpg', 'foo/bar.jpg', 'Місто.png'].map(name => ({ name }));
  const names = outputNames(files, 'png');
  assert.deepEqual(names, ['Art.png', 'art-2.png', 'art-2-2.png', 'foo_bar.png', 'Місто.png']);
  const zip = await archive(names.map((name, i) => ({ name, blob: new Blob([files[i].name]) })));
  const unpacked = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(Object.keys(unpacked), names);
  names.forEach((name, i) => assert.equal(new TextDecoder().decode(unpacked[name]), files[i].name));
});
