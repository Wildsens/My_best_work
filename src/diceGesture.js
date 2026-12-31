const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
const sampleWindow = 105;

// Use the last part of the stroke, so a player can wind up in the opposite direction.
// A deliberate drag and hold still works as a gentler, distance-based throw.
export function readGesture(start, samples, width, height) {
  const end = samples.at(-1);
  const dx = end.x-start.x, dy = end.y-start.y;
  const distance = Math.hypot(dx,dy);
  if (distance<8) return null;
  const recent = samples.find(p=>end.t-p.t<=sampleWindow) ?? end;
  const vx = end.x-recent.x, vy = end.y-recent.y;
  const travel = Math.hypot(vx,vy);
  const moving = travel>=5;
  const speed = moving ? travel*1000/Math.max(16,end.t-recent.t) : 0;
  const unit = Math.min(width,height);
  const power = .68*(1-Math.exp(-speed/(unit*3.2))) + .32*Math.min(1,distance/(unit*.72));
  return {
    x:clamp(end.x/width,0,1), y:clamp(end.y/height,0,1),
    dx:moving ? vx/travel : dx/distance,
    dy:moving ? vy/travel : dy/distance,
    power,
  };
}

// Capture keeps the release paired with the correct mouse, pen or finger outside the tray.
export function bindThrow(el, {available,aim,release,cancel}) {
  const doc = el.ownerDocument;
  const view = doc.defaultView;
  let active;
  const abort = new AbortController();
  const listen = (target,type,fn)=>target.addEventListener(type,fn,{signal:abort.signal});
  function point(event) {
    return {x:event.clientX-active.rect.left,y:event.clientY-active.rect.top,t:event.timeStamp};
  }
  function down(event) {
    if (!available() || active || !event.isPrimary || event.button!==0) return;
    el.setPointerCapture(event.pointerId);
    active = {id:event.pointerId, rect:el.getBoundingClientRect()};
    active.start = point(event);
    active.samples = [active.start];
  }
  function sample(event) {
    const {samples,start,rect} = active;
    for (const e of event.getCoalescedEvents?.() ?? []) samples.push(point(e));
    samples.push(point(event));
    while (samples.length>1 && event.timeStamp-samples[0].t>sampleWindow) samples.shift();
    return readGesture(start,samples,rect.width,rect.height);
  }
  function move(event) {
    if (event.pointerId!==active?.id) return;
    const gesture = sample(event);
    clearTimeout(active.pause);
    if (!gesture) return cancel();
    aim(gesture);
    active.pause = setTimeout(()=>{
      const {start,samples,rect} = active;
      aim(readGesture(start,[samples.at(-1)],rect.width,rect.height));
    },sampleWindow+1);
  }
  function stop() {
    if (!active) return;
    const {id} = active;
    clearTimeout(active.pause);
    active = null;
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
  }
  function up(event) {
    if (event.pointerId!==active?.id) return;
    const gesture = sample(event);
    stop();
    if (gesture) release(gesture);
    else cancel();
  }
  function reset() {
    if (!active) return;
    stop();
    cancel();
  }
  listen(el,'pointerdown',down);
  listen(el,'pointermove',move);
  listen(el,'pointerup',up);
  for (const type of ['pointercancel','lostpointercapture']) {
    listen(el,type,e=>{ if (e.pointerId===active?.id) reset(); });
  }
  listen(view,'keydown',e=>{ if (e.key==='Escape') reset(); });
  listen(view,'blur',reset);
  listen(view,'resize',reset);
  listen(doc,'visibilitychange',reset);
  return ()=>{ abort.abort(); stop(); };
}
