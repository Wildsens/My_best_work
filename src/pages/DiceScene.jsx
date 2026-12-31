import { useLayoutEffect, useRef } from 'react';
import { diceFor, projectDie } from '../diceGeometry';
import { canMove, reduced } from '../motion';

const typeSize = {4:.69,6:.63,8:.55,10:.43,12:.43,20:.32};

function paintDie(ctx, die, index, time, x, y, radius) {
  const direction = index%2 ? -1 : 1;
  const spin = (1-time)**2 * Math.PI;
  const jump = Math.abs(Math.sin(time*Math.PI*3)) * (1-time)**1.6;
  const faces = projectDie(die, spin*(4+index%3), direction*spin*3.4);
  ctx.save();
  ctx.translate(x - direction*spin*radius*.28, y);
  ctx.scale(radius,radius);
  ctx.fillStyle = 'rgba(5,2,21,'+(.54-jump*.36)+')';
  ctx.beginPath();
  ctx.ellipse(0,.84,.78-jump*.25,.115,0,0,Math.PI*2);
  ctx.fill();
  ctx.translate(0,-jump*.55);
  ctx.rotate(direction*spin*1.55);
  ctx.lineJoin = 'round';
  for (const face of faces) {
    const {points,n,u,v,center,text} = face;
    const light = Math.max(0, -.43*n[0]-.69*n[1]+.57*n[2]);
    const hue = die.digit==='units' ? 219 : 259;
    const fill = ctx.createLinearGradient(-.35,-.85,.25,.85);
    fill.addColorStop(0, 'hsl('+hue+' 82% '+(23+light*48)+'%)');
    fill.addColorStop(1, 'hsl('+(hue-14)+' 62% '+(9+light*26)+'%)');
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p[0],p[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(.023,1.35/radius);
    ctx.strokeStyle = '#251641';
    ctx.stroke();
    ctx.lineWidth *= .52;
    ctx.strokeStyle = 'rgba(255,232,189,'+(.58+light*.42)+')';
    ctx.stroke();
    if (n[2]<.12 || (radius<36 && !face.selected)) continue;
    ctx.save();
    ctx.clip();
    const size = typeSize[die.sides] * (text.length>1 ? .93 : 1.12);
    ctx.transform(u[0]*size,u[1]*size,v[0]*size,v[1]*size,center[0],center[1]);
    ctx.scale(.01,.01);
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 100px Georgia, serif';
    ctx.fillStyle = '#1e104e';
    ctx.fillText(text,0,6);
    ctx.fillStyle = n[2]>.8 ? '#fff8e7' : 'rgba(237,220,255,'+(.18+.48*n[2])+')';
    ctx.fillText(text,0,1);
    if (text==='6' || text==='9') ctx.fillRect(-15,40,30,4);
    ctx.restore();
  }
  ctx.restore();
}

export default function DiceScene({ roll, sides }) {
  const canvas = useRef(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const dice = roll ? diceFor(roll.sides,roll.values) : diceFor(sides,[sides]);
    const started = performance.now();
    let frame, width, height;
    function draw(now) {
      if (!width || !height) return;
      const elapsed = roll && canMove() && !document.hidden ? now-started : Infinity;
      const pairs = dice[0].digit ? 2 : 1;
      const count = dice.length/pairs;
      const cols = Math.min(count,Math.max(1,Math.round(Math.sqrt(count*width/(height*pairs)))));
      const rows = Math.ceil(count/cols);
      const cell = Math.min(width/(cols*pairs),height/rows);
      ctx.clearRect(0,0,width,height);
      dice.forEach((die,i)=>{
        const row = Math.floor(i/(cols*pairs));
        const across = Math.min(cols*pairs,dice.length-row*cols*pairs);
        const x = width/2 + (i%(cols*pairs) - (across-1)/2)*cell;
        const y = height/2 + (row-(rows-1)/2)*cell;
        const t = Math.min(1,Math.max(0,(elapsed-(i%6)*31)/900));
        paintDie(ctx,die,i,t,x,y,.455*cell);
      });
      if (elapsed < 900 + Math.min(5,dice.length-1)*31) frame = requestAnimationFrame(draw);
    }
    function resize() {
      cancelAnimationFrame(frame);
      const dpr = Math.min(window.devicePixelRatio || 1,2);
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = Math.round(width*dpr);
      el.height = Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      draw(performance.now());
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    reduced.addEventListener('change',resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change',resize);
    };
  }, [roll, sides]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
