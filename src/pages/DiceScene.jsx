import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { projectDie } from '../diceGeometry';
import { physicalDice, hue as dieHue } from '../dicePool';
import { cos, sin, createPoolThrow, aimThrow, projectBody, results, STEP, tableRadius } from '../dicePhysics';
import { bindThrow } from '../diceGesture';
import { canMove, reduced } from '../motion';

const typeSize = {4:.69,6:.69,8:.59,10:.45,12:.46,20:.36};

function shadow(ctx,x,y,radius,z) {
  const lift = Math.max(0,z-.7);
  ctx.save();
  ctx.translate(x+z*radius*.19,y+z*radius*.08);
  ctx.scale(radius*(1+lift*.14),radius*.88);
  const fill = ctx.createRadialGradient(0,0,.35,0,0,1.36);
  fill.addColorStop(0,'#050214ed');
  fill.addColorStop(.45,'#09041eac');
  fill.addColorStop(1,'#09031e00');
  ctx.globalAlpha = 1/(1+lift*.56);
  ctx.fillStyle = fill;
  ctx.fillRect(-1.4,-1.4,2.8,2.8);
  ctx.restore();
}

function number(ctx,text,selected) {
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='bold 100px Georgia, serif';
  ctx.fillStyle = '#18092f';
  ctx.fillText(text,0,5);
  ctx.fillStyle = selected ? '#fff9db' : '#e4d7ffa6';
  ctx.fillText(text,0,0);
  if (text==='6' || text==='9') ctx.fillRect(-15,40,30,4);
}

function paintDie(ctx,die,faces,x,y,radius) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(radius,radius);
  ctx.lineJoin = 'round';
  const edge = ctx.createLinearGradient(-.4,-.8,.6,.8);
  edge.addColorStop(0,'#fff7d8');
  edge.addColorStop(.5,'#deb676');
  edge.addColorStop(1,'#83537b');
  for (const face of faces) {
    const {points,n,u,v,center,text} = face;
    const light = Math.max(0, -.43*n[0]-.69*n[1]+.57*n[2]);
    const hue = die.digit ? dieHue[100] + (die.digit==='units' ? 18 : 0) : dieHue[die.sides];
    const fill = ctx.createLinearGradient(-.35,-.85,.25,.85);
    const shine = Math.pow(Math.max(0,-.24*n[0]-.39*n[1]+.888*n[2]),22);
    fill.addColorStop(0,'hsl('+hue+' 78% '+(24+light*46+shine*22)+'%)');
    fill.addColorStop(.55,'hsl('+(hue-7)+' 68% '+(13+light*33+shine*21)+'%)');
    fill.addColorStop(1,'hsl('+(hue-17)+' 66% '+(10+light*21)+'%)');
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p[0],p[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(.035,1.65/radius);
    ctx.strokeStyle = '#251641';
    ctx.stroke();
    ctx.lineWidth *= .55;
    ctx.strokeStyle = edge;
    ctx.stroke();
    if (n[2]<.09 || (radius<31 && !face.selected && !face.corners)) continue;
    ctx.save();
    ctx.clip();
    if (face.corners) {
      for (const corner of face.corners) {
        const px = center[0]*.48+corner.point[0]*.52;
        const py = center[1]*.48+corner.point[1]*.52;
        ctx.save();
        ctx.translate(px,py);
        ctx.rotate(Math.atan2(corner.point[0]-center[0], center[1]-corner.point[1]));
        ctx.scale(.0039,.0039);
        number(ctx,corner.text,corner.selected);
        ctx.restore();
      }
    } else {
      const size = typeSize[die.sides] * (text.length>1 ? .92 : 1.13) / 100;
      ctx.transform(u[0]*size,u[1]*size,v[0]*size,v[1]*size,center[0],center[1]);
      number(ctx,text,face.selected);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTable(ctx,sim,w,h) {
  const r = tableRadius(sim,w,h);
  const dice = sim.bodies.map(body=>{
    const {x,y,z} = body.position;
    return {body,x:w/2+x*r,y:h/2+(y*cos+.27)*r,z,depth:y*sin+z*cos};
  }).sort((a,b)=>a.depth-b.depth);
  for (const d of dice) shadow(ctx,d.x,d.y,r,d.z);
  for (const d of dice) {
    paintDie(ctx,d.body,projectBody(d.body),d.x,d.y-d.z*sin*r,r*(1+.036*(d.z-.7)));
  }
}

function preview(ctx,pool,w,h) {
  const dice = physicalDice(pool);
  const cols = Math.min(dice.length,Math.max(1,Math.round(Math.sqrt(dice.length*w/h))));
  const rows = Math.ceil(dice.length/cols);
  const r = Math.min(h*.32,h/(rows*2.35),w/(cols*2.35));
  dice.forEach((die,i)=>{
    const row = Math.floor(i/cols);
    const length = Math.min(cols,dice.length-row*cols);
    const x = w/2 + (i%cols-(length-1)/2)*r*2.15;
    const y = h/2 + (row-(rows-1)/2)*r*2.12;
    shadow(ctx,x,y+r*.27,r,.7);
    paintDie(ctx,die,projectDie(die,0,0),x,y,r);
  });
}

function guide(ctx,{x,y,r},{dx,dy,power},w,h) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(dy,dx));
  const reach = Math.min(r,42)+22+power*68;
  const edge = (p,size,d)=>d===0 ? Infinity : (d>0 ? size-p : p)/Math.abs(d);
  const length = Math.min(reach,edge(x,w,dx)-8,edge(y,h,dy)-8);
  const trail = ctx.createLinearGradient(-reach,0,length,0);
  trail.addColorStop(0,'#FFE3A400');
  trail.addColorStop(.5,'#FFE3A4');
  trail.addColorStop(1,'#FFFBE4');
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.lineWidth=2.5;
  ctx.shadowColor='#120720';
  ctx.shadowBlur=4;
  ctx.strokeStyle=trail;
  ctx.beginPath();
  ctx.moveTo(-reach,0);
  ctx.lineTo(length,0);
  for (const dir of [-1,1]) {
    ctx.moveTo(length-10,dir*7);
    ctx.lineTo(length,0);
  }
  ctx.stroke();
  ctx.restore();
}

export default function DiceScene({roll,pool,onLand,onImpact,onPower,onThrow}) {
  const canvas = useRef(null);
  const prepared = useRef(null);
  const launch = useEffectEvent(onThrow);
  useLayoutEffect(()=>{
    const el = canvas.current;
    const ctx = el.getContext('2d');
    let frame, w, h, sim, hand, aiming, finished = false;
    const setup = ()=>createPoolThrow(pool,Math.max(.35,Math.min(4,w/(h||1))));
    let last = performance.now(), accumulated = 0;
    function paint() {
      if (!ctx || !w || !h) return;
      ctx.clearRect(0,0,w,h);
      if (hand) {
        drawTable(ctx,hand,w,h);
        guide(ctx,aiming.center,aiming.gesture,w,h);
      } else if (sim) drawTable(ctx,sim,w,h);
      else preview(ctx,pool,w,h);
    }
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1,2);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w*dpr);
      el.height = Math.round(h*dpr);
      ctx?.setTransform(dpr,0,0,dpr,0,0);
      paint();
    }
    function draw(now) {
      if (!sim || finished) return;
      const instant = !canMove() || document.hidden || !ctx;
      accumulated += instant ? 5 : Math.max(0,Math.min(.1,(now-last)/1000));
      last = now;
      while (accumulated>=STEP && !finished) {
        finished = sim.step(instant ? null : onImpact);
        accumulated -= STEP;
      }
      paint();
      if (finished) {
        if (instant && !document.hidden) onImpact('felt',6,0);
        onLand(roll,results(sim.bodies));
      } else frame = requestAnimationFrame(draw);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      draw(performance.now());
    }
    resize();
    if (roll) {
      sim = roll.manual && prepared.current ? prepared.current : setup();
      prepared.current = null;
      draw(last);
    }
    let aimFrame;
    function hold(gesture) {
      hand ??= setup();
      aiming = {center:aimThrow(hand,gesture,w,h),gesture};
    }
    const unbind = bindThrow(el,{
      available:()=>!sim || finished,
      aim(gesture) {
        hold(gesture);
        if (aimFrame) return;
        aimFrame = requestAnimationFrame(()=>{
          aimFrame = null;
          onPower(aiming.gesture.power);
          paint();
        });
      },
      release(gesture) {
        cancelAnimationFrame(aimFrame);
        hold(gesture);
        prepared.current = hand;
        launch();
      },
      cancel() {
        if (!hand) return;
        cancelAnimationFrame(aimFrame);
        aimFrame = hand = null;
        onPower(null);
        paint();
      },
    });
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    reduced.addEventListener('change',visibility);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      unbind();
      cancelAnimationFrame(aimFrame);
      if (hand) onPower(null);
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change',visibility);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[roll,pool,onLand,onImpact,onPower]);
  return <div className="throw-tray" aria-hidden="true">
    <svg viewBox="-100 -100 200 200" className="tray-inlay" fill="none" stroke="currentColor" strokeWidth=".65">
      <circle r="84"/><circle r="88"/><circle r="49"/>
      {Array.from({length:8},(_,i)=><g key={i} transform={'rotate('+i*45+')'}>
        <path d="M-11 -27 L0 -78 L11 -27 L0 -43 Z M0 -78 V-43 M-4 -86 L0 -96 L4 -86 L0 -79 Z"/>
        <path d="M-6 -57 L0 -74 L6 -57" />
      </g>)}
    </svg>
    <canvas ref={canvas}/>
  </div>;
}
