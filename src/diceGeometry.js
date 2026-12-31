const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const scale = (p,k) => p.map(x => x*k);
const sub = (a,b) => a.map((x,i) => x-b[i]);
const unit = p => scale(p,1/Math.hypot(...p));
const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
const cache = new Map();

// Find supporting planes and collect coplanar vertices into one polygon per face.
function hull(points) {
  const faces = new Map();
  for (let i=0;i<points.length;i++) for (let j=i+1;j<points.length;j++) for (let k=j+1;k<points.length;k++) {
    const a = points[i];
    let n = cross(sub(points[j],a),sub(points[k],a));
    if (Math.hypot(...n) < 1e-7) continue;
    n = unit(n);
    if (dot(n,a)<0) n = scale(n,-1);
    const distances = points.map(p => dot(n,p)-dot(n,a));
    if (distances.some(d=>d>1e-6)) continue;
    const ids = distances.flatMap((d,index)=> Math.abs(d)<1e-6 ? [index] : []);
    const key = ids.join(',');
    if (faces.has(key)) continue;
    const center = a.map((_,axis)=> ids.reduce((sum,id)=>sum+points[id][axis],0)/ids.length);
    const v = unit(sub(points[ids[0]],center));
    const u = cross(v,n);
    const angle = id => {
      const p = sub(points[id],center);
      return Math.atan2(dot(p,v),dot(p,u));
    };
    ids.sort((l,r)=>angle(l)-angle(r));
    faces.set(key,{ids,n,center,u,v});
  }
  return [...faces.values()];
}

function dual(vertices) {
  return hull(vertices).map(({n,center})=>scale(n,1/dot(n,center)));
}

function vertices(sides) {
  const signs = [-1,1];
  const cyclic = ([x,y,z]) => [[x,y,z],[z,x,y],[y,z,x]];
  const corners = signs.flatMap(x=>signs.flatMap(y=>signs.map(z=>[x,y,z])));
  if (sides===4) return corners.filter(([x,y,z])=>x*y*z>0);
  if (sides===6) return corners;
  if (sides===8) return signs.flatMap(x=>cyclic([x,0,0]));
  if (sides===10) return dual(Array.from({length:10},(_,i)=>
    [Math.cos(i*Math.PI/5), Math.sin(i*Math.PI/5), i%2 ? .55 : -.55]));
  const phi = (1+Math.sqrt(5))/2;
  const icosa = signs.flatMap(x=>signs.flatMap(y=>cyclic([0,x,y*phi])));
  return sides===12 ? dual(icosa) : icosa;
}

export function mesh(sides) {
  if (cache.has(sides)) return cache.get(sides);
  const raw = vertices(sides);
  const radius = Math.max(...raw.map(p=>Math.hypot(...p)));
  const points = raw.map(p=>scale(p,1/radius));
  const faces = hull(points);
  // Number opposite faces as complementary pairs where the solid has them.
  let next = 1;
  for (const face of faces) {
    // Keep the cube upright and align the kites of a d10 with the long axis.
    if (sides===6 || sides===10) {
      const corners = face.ids.map(i=>points[i]);
      const pole = corners.find(p=>Math.abs(p[2])>.999);
      face.v = sides===6 ? unit(sub(corners[1],corners[0])) : unit(sub(pole,face.center));
      face.u = cross(face.v,face.n);
    }
    if (face.number) continue;
    face.number = next++;
    const opposite = faces.find(f => dot(f.n,face.n)<-.99999);
    if (opposite) opposite.number = sides+1-face.number;
  }
  const shape = {points,faces};
  cache.set(sides,shape);
  return shape;
}

export function diceFor(sides,values) {
  if (sides!==100) return values.map(number=>({sides,number}));
  // Percentile dice read 00 plus 0 as one hundred.
  return values.flatMap(value=>[
    {sides:10,number:Math.floor(value/10)%10 || 10, digit:'tens'},
    {sides:10,number:value%10 || 10, digit:'units'},
  ]);
}

export function labelFor(number,digit) {
  if (digit==='tens') return (number%10)+'0';
  return String(digit ? number%10 : number);
}

// The chosen face defines the camera axes at rest. Spin the entire solid, including its lettering.
export function projectDie(die,spin,twist) {
  const {points,faces} = mesh(die.sides);
  const target = faces.find(f=>f.number===die.number);
  const pitch = spin + (die.sides===6 ? -.33 : -.09);
  const yaw = twist + (die.sides===6 ? .42 : .10);
  const sx=Math.sin(pitch), cx=Math.cos(pitch), sy=Math.sin(yaw), cy=Math.cos(yaw);
  const rotate = p => {
    const x=dot(p,target.u), y=dot(p,target.v), z=dot(p,target.n);
    const depth=y*sx+z*cx;
    return [x*cy+depth*sy,y*cx-z*sx,depth*cy-x*sy];
  };
  const projected = points.map(rotate);
  return faces.map(face=>({
    n:rotate(face.n), u:rotate(face.u), v:rotate(face.v), center:rotate(face.center),
    points:face.ids.map(i=>projected[i]), text:labelFor(face.number,die.digit),
    selected:face===target,
  })).filter(f=>f.n[2]>0);
}
