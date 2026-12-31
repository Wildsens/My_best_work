import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createThrow, results, projectBody, STEP } from '../src/dicePhysics.js';
import { impactSamples } from '../src/diceAudio.js';

function sequence(seed=999) {
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}

for (const sides of [4,6,8,10,12,20,100]) {
  test('d'+sides+' tumbles, rebounds and shows its physical result',()=>{
    const sim = createThrow(sides,4,1.7,sequence());
    const body = sim.bodies[0];
    const start = body.position.clone();
    const rotation = body.quaternion.clone();
    let rebound = false, elapsed = 0;
    const hits = new Set();
    const impact = (kind,strength,pan)=>{
      hits.add(kind);
      assert.ok(Number.isFinite(strength) && strength>0);
      assert.ok(Math.abs(pan)<=1);
    };
    while (!sim.step(impact)) {
      elapsed += STEP;
      if (hits.has('felt') && body.velocity.z>1) rebound = true;
      assert.ok(elapsed<4.05);
    }
    assert.ok(rebound && elapsed>.5);
    assert.ok(body.position.distanceTo(start)>2);
    assert.notDeepEqual(body.quaternion,rotation);
    if (sides===6) assert.deepEqual(hits,new Set(['felt','dice','rail']));
    const values = results(sim.bodies);
    assert.equal(values.length,4);
    assert.ok(values.every(n=>Number.isInteger(n) && n>=1 && n<=sides));
    const labels = sim.bodies.map(b=>{
      const visible = projectBody(b);
      if (sides===4) return Number(visible.flatMap(f=>f.corners).find(c=>c.selected).text);
      return Number(visible.find(f=>f.selected).text);
    });
    values.forEach((value,i)=>{
      const displayed = sides===100 ? (labels[2*i]+labels[2*i+1] || 100) : labels[i];
      assert.equal(value,displayed);
    });
  });
}
test('maximum percentile batch fits a narrow tray and stops',()=>{
  const sim = createThrow(100,20,1.12,sequence(51));
  let steps=0;
  while (!sim.step()) assert.ok(++steps<=4/STEP+1);
  assert.equal(sim.bodies.length,40);
  for (const b of sim.bodies) {
    assert.ok(Math.abs(b.position.x)<sim.width/2 && Math.abs(b.position.y)<sim.height/2 && b.position.z>0);
  }
  assert.equal(results(sim.bodies).length,20);
});
test('impact samples are distinct, bounded and decay to silence',()=>{
  const clips = ['rail','dice','felt'].map(k=>impactSamples(k,48000,1,sequence()));
  const power = data => data.reduce((sum,s)=>sum+s*s,0);
  for (const clip of clips) {
    assert.ok(clip.every(x=>Math.abs(x)<=1));
    assert.ok(power(clip.slice(0,480))>1);
    assert.ok(power(clip.slice(-480))<.001);
    assert.equal(Math.abs(clip.at(-1)),0);
  }
  assert.notDeepEqual(clips[0],clips[1]);
  assert.notDeepEqual(clips[1],clips[2]);
});
