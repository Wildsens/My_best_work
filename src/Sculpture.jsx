import { t } from './i18n';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Shuffle } from 'lucide-react';
import { reduced } from './motion';
import vertex from './sculpture.vert.glsl?raw';
import fragment from './sculpture.frag.glsl?raw';
import fallback from './assets/ribbon.webp';

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  // Wrap both axes of the mesh so there are no seams as it turns.
  const rings = 288, sides = 64;
  const angles = new Float32Array(rings * sides * 2);
  const indices = new Uint16Array(rings * sides * 6);
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = ((i + 1) % rings) * sides + j;
      const next = (j + 1) % sides - j;
      angles[2*a] = i * Math.PI * 2 / rings;
      angles[2*a+1] = j * Math.PI * 2 / sides;
      indices.set([a, b, a+next, b, b+next, a+next], a*6);
    }
  }
  function buffer(target, data) {
    const result = gl.createBuffer();
    gl.bindBuffer(target, result);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return result;
  }
  const points = buffer(gl.ARRAY_BUFFER, angles);
  const triangles = buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 'time');
  const cursor = gl.getUniformLocation(program, 'cursor');
  const scale = gl.getUniformLocation(program, 'scale');
  const daylight = gl.getUniformLocation(program, 'daylight');
  const scroll = gl.getUniformLocation(program, 'scroll');
  const forms = gl.getUniformLocation(program, 'forms');
  return {
    resize() {
      const ratio = Math.min(devicePixelRatio, 2, 1400 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(scale, .224, .224);
    },
    setDaylight(light) {
      gl.uniform1i(daylight, light ? 1 : 0);
    },
    draw(seconds, x, y, progress, bloom, orbit) {
      gl.uniform2f(forms, bloom, orbit);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      gl.uniform1f(scroll, progress);
      gl.uniform2f(cursor, x, y);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() {
      gl.deleteBuffer(points);
      gl.deleteBuffer(triangles);
      gl.deleteProgram(program);
    }
  };
}

export function useSculpture(light) {
  const canvas = useRef(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(() => reduced.matches || document.documentElement.hasAttribute('data-paused'));
  const [version, setVersion] = useState(0);
  const [shape, setShape] = useState(0);
  const controller = useRef(null);

  function toggleMotion() {
    document.documentElement.toggleAttribute('data-paused', !paused);
    try {
      if (paused) sessionStorage.removeItem('wildsen-paused');
      else sessionStorage.setItem('wildsen-paused', '1');
    } catch { /* Private browsing can disable storage. */ }
    setPaused(!paused);
  }

  useEffect(() => {
    const onChange = () => setPaused(reduced.matches || document.documentElement.hasAttribute('data-paused'));
    reduced.addEventListener('change', onChange);
    return () => reduced.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const renderer = createRenderer(element);
    if (!renderer) return;
    const container = element.closest('.intro');
    function lost(event) { event.preventDefault(); setReady(false); }
    function restored() { setVersion(v => v + 1); }
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', restored);
    let frame, last, seconds = 0, x = 0, y = 0, targetX = 0, targetY = 0;
    let visible = false, playing = false, progress = 0, distance = 1;
    let target = 0, bloom = 0, orbit = 0;
    function draw() { renderer.draw(seconds, x, y, progress, bloom, orbit); }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, .06);
      last = now;
      seconds += dt;
      const ease = 1 - Math.exp(-5 * dt);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      progress += (Math.min(1, Math.max(0, window.scrollY / distance)) - progress) * ease;
      const blend = Math.min(1, dt * 5);
      bloom += (Number(target === 1) - bloom) * blend;
      orbit += (Number(target === 2) - orbit) * blend;
      draw();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && playing && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    controller.current = (value, lightMode, next) => {
      playing = value;
      target = next;
      if (!playing) {
        bloom = Number(target === 1);
        orbit = Number(target === 2);
      }
      renderer.setDaylight(lightMode);
      draw();
      sync();
    };
    function resize() {
      distance = Math.max(1, container.clientHeight);
      renderer.resize();
      draw();
    }
    function move(event) {
      if (!playing || event.pointerType === 'touch') return;
      const bounds = container.getBoundingClientRect();
      targetX = (event.clientX - bounds.left) / bounds.width - .5;
      targetY = (event.clientY - bounds.top) / bounds.height - .5;
    }
    function reset() { targetX = targetY = 0; }
    const bounds = new ResizeObserver(resize);
    const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    bounds.observe(element);
    view.observe(element);
    container.addEventListener('pointermove', move);
    container.addEventListener('pointerleave', reset);
    document.addEventListener('visibilitychange', sync);
    resize();
    setReady(true);
    return () => {
      controller.current = null;
      cancelAnimationFrame(frame);
      bounds.disconnect();
      view.disconnect();
      container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerleave', reset);
      document.removeEventListener('visibilitychange', sync);
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', restored);
      renderer.dispose();
    };
  }, [version]);

  useEffect(() => { controller.current?.(!paused && ready, light, shape); }, [paused, ready, version, light, shape]);

  const Icon = paused ? Play : Pause;
  const label = paused ? t("Play animation") : t("Pause animation");
  const artwork = (
    <>
      {!ready && <img className="ribbon" src={fallback} width="1536" height="1024" alt="" />}
      <canvas className="sculpture" aria-hidden="true" ref={canvas} />
    </>
  );
  const motionButton = (ready || !reduced.matches) && (
    <button type="button" className="motion-switch" aria-label={label}
      title={label} onClick={toggleMotion}>
      <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
    </button>
  );
  const shapes = [t("Knot"),t("Bloom"),t("Orbit")];
  const shapeButton = ready && <button type="button" className="shape-switch edge-action" onClick={()=>setShape((shape+1)%shapes.length)}
    aria-label={t("Change sculpture, currently") + ' ' + shapes[shape]} title={t("Change sculpture")}>
    <span aria-live="polite">{shapes[shape]} <small>0{shape+1}</small></span>
    <span><Shuffle size={17} strokeWidth={1.6}/></span>
  </button>;
  return { artwork, motionButton, shapeButton };
}
