import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diceFor, mesh, projectDie } from '../src/diceGeometry.js';

for (const [sides,vertices] of [[4,3],[6,4],[8,3],[10,4],[12,5],[20,3]]) {
  test('d'+sides+' has distinct faces and lands on every requested result',()=>{
    const {faces} = mesh(sides);
    assert.equal(faces.length,sides);
    assert.ok(faces.every(face=>face.ids.length===vertices));
    for(let number=1;number<=sides;number++) {
      const die = diceFor(sides,[number])[0];
      const front = projectDie(die,0,0).sort((a,b)=>b.n[2]-a.n[2])[0];
      assert.equal(front.text,String(number));
      assert.ok(front.selected && front.u[0]>.8 && front.v[1]>.8);
    }
  });
}
test('paired percentile dice display 1 to 100 in order',()=>{
  const values = Array.from({length:100},(_,i)=>i+1);
  const labels = diceFor(100,values).map(d=>projectDie(d,0,0).find(f=>f.selected).text);
  assert.equal(labels.length,200);
  for(const value of values) {
    const [tens,units] = labels.slice((value-1)*2,value*2);
    assert.equal(tens.length,2);
    assert.equal(+tens + +units || 100,value);
  }
});
