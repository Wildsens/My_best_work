import { Body, ConvexPolyhedron, Mat3, Plane, Vec3, World } from 'cannon-es';
import { mesh, labelFor } from './diceGeometry.js';
import { physicalDice } from './dicePool.js';

export const STEP = 1/120;
const up = new Vec3(0,0,1);

// World units are die radii. The collider and the drawing share the same vertices.
function solid(sides) {
  const { points, faces } = mesh(sides);
  return new ConvexPolyhedron({
    vertices: points.map(p => new Vec3(...p)),
    faces: faces.map(f => [...f.ids]),
  });
}

function orient(q, random) {
  // Uniform starting orientation, including rotation about the throw axis.
  const t = random(), a = random()*2*Math.PI, b = random()*2*Math.PI;
  const s = Math.sqrt(1-t), c = Math.sqrt(t);
  q.set(s*Math.sin(a), s*Math.cos(a), c*Math.sin(b), c*Math.cos(b));
}

function upwardFace(body) {
  const local = body.vectorToLocalFrame(up);
  const {faces} = mesh(body.sides);
  // A tetrahedron sits on a face. Read the opposite vertex.
  const sign = body.sides === 4 ? -1 : 1;
  const score = ({n}) => sign*(local.x*n[0] + local.y*n[1] + local.z*n[2]);
  return faces.reduce((best,face)=>score(face)>score(best) ? face : best);
}

export function results(bodies) {
  const values = [];
  for (let i=0;i<bodies.length;i++) {
    const n = upwardFace(bodies[i]).number;
    if (bodies[i].digit === 'tens') {
      const units = upwardFace(bodies[++i]).number;
      values.push((n%10)*10 + units%10 || 100);
    } else values.push(n);
  }
  return values;
}

export function createThrow(sides, count, aspect, random=Math.random) {
  return createPoolThrow([{sides,count}],aspect,random);
}

export function createPoolThrow(pool, aspect, random=Math.random) {
  const world = new World({gravity:new Vec3(0,0,-48), allowSleep:true});
  world.solver.iterations = 12;
  Object.assign(world.defaultContactMaterial,{
    friction:.32, restitution:.46, contactEquationRelaxation:3,
  });
  const dice = physicalDice(pool);
  const size = dice.length;
  const height = Math.max(5.6,5.6/aspect,Math.sqrt(size*12/aspect));
  const width = height*aspect;
  function boundary(x,y,nx,ny,nz) {
    const wall = new Body({shape:new Plane(),position:new Vec3(x,y,0)});
    wall.quaternion.setFromVectors(up,new Vec3(nx,ny,nz));
    world.addBody(wall);
    return wall;
  }
  const floor = boundary(0,0,0,0,1);
  for (const sign of [-1,1]) {
    boundary(-sign*width/2,0,sign,0,0);
    boundary(0,-sign*height/2,0,sign,0);
  }
  const side = random()<.5 ? -1 : 1;
  const rowCount = Math.min(size,Math.floor(height/2.1));
  const spread = (height - 2.2 - (rowCount-1)*2.08);
  const offset = (random()-.5)*spread;
  const bodies = dice.map(({sides:type,digit},i)=>{
    const row = i%rowCount;
    const col = Math.floor(i/rowCount);
    const y = offset + (row-(rowCount-1)/2)*2.08;
    const body = new Body({
      mass:1,shape:solid(type),
      position:new Vec3(side*(width/2-1.08-col*2.08),y,2.35+random()*1.65),
      velocity:new Vec3(-side*(9+random()*6),-y*.95+(random()-.5)*9,random()*3-2),
      angularVelocity:new Vec3((random()-.5)*26,-side*(9+random()*13),(random()-.5)*25),
      linearDamping:.14, angularDamping:.26, sleepSpeedLimit:.23, sleepTimeLimit:.14,
    });
    orient(body.quaternion,random);
    body.sides = type;
    body.digit = digit;
    world.addBody(body);
    return body;
  });
  let lastHit = -1;
  function step(onHit) {
    world.step(STEP);
    // Contact impulses include subsequent taps when a rolling edge hits the felt.
    let peak = 1.05, impact;
    for (const c of world.contacts) {
      const impulse = c.multiplier * STEP;
      if (impulse > peak) {
        peak = impulse;
        impact = c;
      }
    }
    if (impact && world.time-lastHit>.032) {
      const {bi,bj} = impact;
      const moving = bi.mass ? bi : bj;
      const kind = bi===floor || bj===floor ? 'felt' : bi.mass && bj.mass ? 'dice' : 'rail';
      onHit?.(kind,peak,2*moving.position.x/width);
      lastHit = world.time;
    }
    // Rolling resistance and spin decay as the dice lose energy on the felt.
    for (const body of bodies) {
      if (body.position.z<1.03) {
        body.angularVelocity.scale(Math.exp(-STEP*(world.time>1.6 ? 4 : 1.1)),body.angularVelocity);
      }
    }
    return bodies.every(b => b.sleepState===Body.SLEEPING) || world.time>=4;
  }
  return {bodies, width, height, step};
}

// Orthographic camera tilted towards the near rail. Rotate the lettering with each face.
export const tilt = .30;
export const cos = Math.cos(tilt), sin = Math.sin(tilt);

export function tableRadius(sim,w,h) {
  return Math.min(w/(sim.width+.35),h/(sim.height*cos+.42));
}

// Map the gesture through the tilted camera onto the table. The same bodies are
// held under the pointer and then released, with no change of pose at lift-off.
export function aimThrow(sim,gesture,w,h) {
  const {bodies,width,height} = sim;
  const {x,y,dx,dy,power} = gesture;
  const r = tableRadius(sim,w,h);
  const cols = Math.min(bodies.length,Math.floor(width/2.1),Math.ceil(Math.sqrt(bodies.length*width/height)));
  const rows = Math.ceil(bodies.length/cols);
  const gap = 2.06;
  const clamp = (val,bound)=>Math.max(-bound,Math.min(bound,val));
  const z = 1.5;
  const cx = clamp((x-.5)*w/r,width/2-1.1-gap*(cols-1)/2);
  const cy = clamp(((y-.5)*h/r+z*sin-.27)/cos,height/2-1.1-gap*(rows-1)/2);
  const speed = (3.5+power*19)/Math.hypot(dx,dy/cos);
  bodies.forEach((body,i)=>{
    const row = Math.floor(i/cols);
    const length = Math.min(cols,bodies.length-row*cols);
    const ox = (i%cols-(length-1)/2)*gap;
    const oy = (row-(rows-1)/2)*gap;
    body.position.set(cx+ox,cy+oy,z);
    body.aabbNeedsUpdate = true;
    // A slight inward spread lets a handful of dice knock against one another.
    const vx = speed*dx-ox*.38;
    const vy = speed*dy/cos-oy*.38;
    body.velocity.set(vx,vy,1+power*6.5);
    const spin = 1.12+.14*Math.sin(i*2.4);
    body.angularVelocity.set(-vy*spin,vx*spin,(3+power*8)*Math.cos(i*2.4));
  });
  return {x:w/2+cx*r,y:h/2+(cy*cos+.27-z*sin)*r,r};
}

export function projectBody(body) {
  const {points,faces} = mesh(body.sides);
  const m = new Mat3().setRotationFromQuaternion(body.quaternion).elements;
  const rotate = ([a,b,c]) => {
    const x = m[0]*a+m[1]*b+m[2]*c;
    const y = m[3]*a+m[4]*b+m[5]*c;
    const z = m[6]*a+m[7]*b+m[8]*c;
    return [x,y*cos-z*sin,y*sin+z*cos];
  };
  const top = upwardFace(body);
  const vertices = points.map(rotate);
  return faces.filter(f=>rotate(f.n)[2]>0).map(f=>({
    n:rotate(f.n), u:rotate(f.u), v:rotate(f.v), center:rotate(f.center),
    points:f.ids.map(id=>vertices[id]),text:labelFor(f.number,body.digit),
    selected:f===top,
    // Standard d4 corner markings repeat the vertex number on all three faces.
    corners:body.sides===4 ? f.ids.map(id=>{
      const opposite = faces.find(face=>!face.ids.includes(id));
      return {point:vertices[id], text:String(opposite.number), selected:opposite===top};
    }) : null,
  }));
}
