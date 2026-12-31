import {Vec3} from 'cannon-es';
import {mesh} from '../src/diceGeometry.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countDice,initialPool,maxDice,mixedPool,nextType,notation,physicalDice,scoreRoll,types} from '../src/dicePool.js';
import {aimThrow,createPoolThrow,projectBody,results} from '../src/dicePhysics.js';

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
