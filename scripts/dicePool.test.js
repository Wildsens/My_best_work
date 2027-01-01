import {Vec3} from 'cannon-es';
import {mesh} from '../src/diceGeometry.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canChooseD20,countDice,initialPool,maxDice,mixedPool,nextType,notation,physicalDice,scoreRoll,types,withD20Pair} from '../src/dicePool.js';
import {aimThrow,createPoolThrow,projectBody,results} from '../src/dicePhysics.js';

test('advantage and disadvantage keep one d20, all other dice and one modifier',()=>{
  const base=[mixedPool[1],mixedPool[0],{sides:100,count:1}];
  for(const mode of ['advantage','disadvantage']) {
    const pool=withD20Pair(base,mode);
    assert.equal(physicalDice(pool).length,6);
    for(const [a,b] of [[3,18],[18,3],[7,7]]) {
      const r=scoreRoll({pool,mode,modifier:-2},[2,4,a,b,100]);
      const kept=mode==='advantage'?Math.max(a,b):Math.min(a,b);
      assert.equal(r.total,104+kept);
      assert.deepEqual(r.groups[1],{sides:20,values:[a,b],kept});
    }
  }
});

test('ordinary 2d20 stays additive and the extra d20 respects the 20-dice limit',()=>{
  const normal=[{sides:20,count:2}];
  assert.equal(canChooseD20(normal),false);
  assert.equal(scoreRoll({pool:normal,modifier:1},[3,18]).total,22);
  const full=[...initialPool,{sides:6,count:19}];
  assert.equal(withD20Pair(full,'advantage'),full);
  assert.equal(withD20Pair(initialPool,''),initialPool);
});

test('a mixed preset adds each die and applies the modifier once',()=>{
  assert.equal(nextType(initialPool),6);
  assert.equal(countDice(mixedPool),3);
  assert.equal(notation(mixedPool),'1d20 + 2d6');
  assert.equal(notation(mixedPool,-2),'1d20 + 2d6 − 2');
  assert.equal(notation(mixedPool,1),'1d20 + 2d6 + 1');
  const roll = scoreRoll({pool:mixedPool,modifier:-2},[12,1,4]);
  assert.equal(roll.total,15);
  assert.deepEqual(roll.groups,[{sides:20,values:[12]},{sides:6,values:[1,4]}]);
  assert.equal(nextType(types.map(sides=>({sides,count:1}))),undefined);
});

test('percentile pairs stay together between other kinds of dice',()=>{
  const pool = [{sides:4,count:1},{sides:100,count:2},{sides:10,count:1}];
  assert.deepEqual(physicalDice(pool).map(d=>d.digit || d.sides),[4,'tens','units','tens','units',10]);
  const sim=createPoolThrow(pool,1.8);
  // Point the chosen local face at the sky, or the opposite vertex for d4.
  const values=[3,10,10,8,7,10];
  sim.bodies.forEach((b,i)=>{
    const normals=b.shapes[0].faceNormals;
    const n=normals.find((_,index)=>mesh(b.sides).faces[index].number===values[i]);
    b.quaternion.setFromVectors(n,new Vec3(0,0,b.sides===4?-1:1));
  });
  assert.deepEqual(results(sim.bodies),[3,100,87,10]);
});

for (const aspect of [.4,1.8,3.5]) {
  test('mixed dice share one simulation at tray aspect '+aspect,()=>{
    const pool = types.map(sides=>({sides,count:sides===6?2:1}));
    let seed=579;
    const sim=createPoolThrow(pool,aspect,()=>(seed=seed*16807%2147483647)/2147483647);
    if (aspect!==1.8) aimThrow(sim,{x:.35,y:.63,dx:.8,dy:-.6,power:.66},aspect*500,500);
    assert.equal(sim.bodies.length,9);
    assert.equal(new Set(sim.bodies.map(b=>b.world)).size,1);
    let steps=0;
    while (!sim.step()) assert.ok(++steps<485);
    const vals=results(sim.bodies);
    const {groups,total}=scoreRoll({pool,modifier:3},vals);
    assert.equal(vals.length,countDice(pool));
    assert.equal(total,vals.reduce((a,b)=>a+b,3));
    for (const [i,group] of groups.entries()) {
      assert.equal(group.values.length,pool[i].count);
      assert.ok(group.values.every(n=>n>=1 && n<=group.sides));
    }
    for (const body of sim.bodies) {
      assert.ok(projectBody(body).length>0);
      assert.ok(Math.abs(body.position.x)<sim.width/2 && Math.abs(body.position.y)<sim.height/2);
    }
  });
}

test('a full hand with d100 and other types fits a portrait screen',()=>{
  const pool=[{sides:20,count:1},{sides:100,count:maxDice-1}];
  const sim=createPoolThrow(pool,.44);
  aimThrow(sim,{x:1,y:0,dx:1,dy:0,power:.8},330,750);
  assert.equal(sim.bodies.length,39);
  for(const b of sim.bodies) {
    assert.ok(Math.abs(b.position.x)+1<=sim.width/2 && Math.abs(b.position.y)+1<=sim.height/2);
  }
});
