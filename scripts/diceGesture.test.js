import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindThrow, readGesture } from '../src/diceGesture.js';
import { aimThrow, createThrow, results, cos } from '../src/dicePhysics.js';

const start = {x:100,y:100,t:0};
const flick = (...points)=>readGesture(start,[start,...points],400,250);

test('fast strokes increase both launch speed and spin, taps do not roll',()=>{
  assert.equal(flick({x:103,y:96,t:12}),null);
  const slow = flick({x:200,y:100,t:100});
  const fast = flick({x:200,y:100,t:40});
  const held = flick({x:200,y:100,t:270});
  assert.ok(held.power<slow.power && slow.power<fast.power && fast.power<=1);
  const sim = createThrow(20,1,1.6);
  const body = sim.bodies[0];
  aimThrow(sim,slow,400,250);
  const speed = body.velocity.length(), spin = body.angularVelocity.length();
  aimThrow(sim,fast,400,250);
  assert.ok(body.velocity.length()>speed && body.angularVelocity.length()>spin);
  const x = body.position.x;
  sim.step();
  assert.ok(body.position.x>x);
});

test('the last stroke overrides the wind-up and projects along the indicated diagonal',()=>{
  const gesture = flick({x:240,y:80,t:170},{x:175,y:145,t:230});
  assert.ok(gesture.dx<0 && gesture.dy>0);
  const sim = createThrow(6,1,1.6);
  const center = aimThrow(sim,gesture,400,250);
  assert.ok(Math.abs(center.x-175)<.01 && Math.abs(center.y-145)<.01);
  const {velocity} = sim.bodies[0];
  assert.ok(velocity.x<0 && Math.abs(velocity.x+velocity.y*cos)<.001);
});

test('manual launches stay inside the rails and do not start overlapping on narrow or wide trays',()=>{
  for (const aspect of [1.12,1.4,1.9,2.6]) {
    for (const count of [1,2,3,5,10,20]) {
      const sim = createThrow(100,count,aspect);
      const gesture = flick({x:700,y:-100,t:20});
      assert.equal(gesture.x,1);
      assert.equal(gesture.y,0);
      aimThrow(sim,gesture,aspect*230,230);
      sim.bodies.forEach((body,i)=>{
        const p = body.position;
        assert.ok(Math.abs(p.x)<=sim.width/2-1 && Math.abs(p.y)<=sim.height/2-1);
        assert.ok(sim.bodies.slice(0,i).every(other=>other.position.distanceTo(p)>=2));
      });
      if (count===20 && aspect===1.12) {
        let steps=0;
        while(!sim.step()) assert.ok(++steps<485);
        assert.equal(results(sim.bodies).length,count);
      }
    }
  }
});

test('touch capture ignores extra fingers and handles release, interruption and cleanup',()=>{
  const doc = Object.assign(new EventTarget(),{defaultView:new EventTarget()});
  let captured, shots=0, aims=0, cancels=0, enabled=true;
  const el = Object.assign(new EventTarget(),{
    ownerDocument:doc,
    getBoundingClientRect:()=>({left:20,top:10,width:320,height:220}),
    setPointerCapture:id=>{captured=id;},
    hasPointerCapture:id=>id===captured,
    releasePointerCapture:()=>{captured=null;},
  });
  function touch(type,clientX,pointerId=1) {
    el.dispatchEvent(Object.assign(new Event(type),{
      pointerType:'touch',button:0,pointerId,isPrimary:pointerId===1,clientX,clientY:100,
    }));
  }
  const cleanup = bindThrow(el,{
    available:()=>enabled,aim:()=>aims++,cancel:()=>cancels++,
    release:g=>{assert.equal(g.dx,1); shots++;},
  });
  touch('pointerdown',40);
  touch('pointermove',100);
  touch('pointerup',160,2);
  assert.equal(captured,1);
  assert.equal(aims,1);
  touch('pointerup',410);
  assert.equal(captured,null);
  assert.equal(shots,1);
  touch('pointerdown',40);
  touch('pointermove',80);
  touch('pointercancel',80);
  touch('pointerup',200);
  assert.equal(cancels,1);
  touch('pointerdown',40);
  doc.defaultView.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
  touch('pointerup',110);
  assert.equal(cancels,2);
  enabled=false;
  touch('pointerdown',40);
  assert.equal(captured,null);
  cleanup();
  enabled=true;
  touch('pointerdown',40);
  touch('pointerup',180);
  assert.equal(shots,1);
});
