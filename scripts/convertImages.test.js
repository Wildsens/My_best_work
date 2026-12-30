import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { archive, dimensions, outputNames } from '../src/convertImages.js';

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
