import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cpuPass, enhance, readNetwork } from '../src/converter/neural.js';
import { resultNames } from '../src/converter/files.js';

const model = readNetwork(readFileSync(new URL('../src/converter/Anime4K_Upscale_CNN_x2_S.glsl', import.meta.url),'utf8'));
const pass = cpuPass.bind(null,model);

test('learned residuals change interpolation and leave alpha intact', () => {
  const source = new Uint8ClampedArray(16*16*4);
  for (let i=0;i<256;i++) {
    source.fill((i%16)<8 ? 42 : 204,i*4,i*4+3);
    source[i*4+3] = 128;
  }
  const neural = pass(source,16,16);
  const linear = cpuPass(model.map(layer => ({bias:[0,0,0,0],weights:new Float32Array(layer.weights.length)})),source,16,16);
  assert.ok(neural.some((n,i) => Math.abs(n-linear[i]) > 5));
  assert.ok(neural.every((n,i) => i%4!==3 || n===128));
});

test('overlapping tiles match whole-frame inference across seams and odd edges', () => {
  const w=523,h=7;
  const input = Uint8ClampedArray.from({length:w*h*4},(_,i)=>(i*29)%251);
  const first = pass(input,w,h);
  assert.deepEqual(enhance(pass,input,w,h,2),first);
  assert.deepEqual(enhance(pass,input,w,h,4),pass(first,w*2,h*2));
  assert.equal(enhance(pass,input,w,h,3).length,w*h*3*3*4);
});

test('neural and ordinary results use distinct names', () => {
  const item = { file:{name:'icon.png'}, settings:{kind:'image',format:'png',scale:2} };
  assert.deepEqual(resultNames([item,{...item,settings:{...item.settings,ai:true}}]),['icon-2x.png','icon-ai-2x.png']);
});
