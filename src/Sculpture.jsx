import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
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
  return {
    resize() {
      const ratio = Math.min(devicePixelRatio, 2, 1400 / canvas.clientWidth);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(scale, .224, .224);
    },
    setDaylight(light) {
      gl.uniform1i(daylight, light ? 1 : 0);
    },
    draw(seconds, x, y) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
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
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [version, setVersion] = useState(0);
  const controller = useRef(null);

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
    let visible = false, playing = false;
    function tick(now) {
      const dt = Math.min((now - last) / 1000, .06);
      last = now;
      seconds += dt;
      const ease = 1 - Math.exp(-5 * dt);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      renderer.draw(seconds, x, y);
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && playing && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    controller.current = (value, lightMode) => {
      playing = value;
      renderer.setDaylight(lightMode);
      renderer.draw(seconds, x, y);
      sync();
    };
    function resize() {
      renderer.resize();
      renderer.draw(seconds, x, y);
    }
    function move(event) {
      if (!playing || event.pointerType === 'touch') return;
      const bounds = container.getBoundingClientRect();
      targetX = (event.clientX - bounds.left) / bounds.width - .5;
      targetY = (event.clientY - bounds.top) / bounds.height - .5;
    }
    function reset() { targetX = targetY = 0; }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setPaused(motion.matches);
    const bounds = new ResizeObserver(resize);
    const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    bounds.observe(element);
    view.observe(element);
    container.addEventListener('pointermove', move);
    container.addEventListener('pointerleave', reset);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', onMotion);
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
      motion.removeEventListener('change', onMotion);
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', restored);
      renderer.dispose();
    };
  }, [version]);

  useEffect(() => { controller.current?.(!paused && ready, light); }, [paused, ready, version, light]);

  const Icon = paused ? Play : Pause;
  const label = paused ? 'Play animation' : 'Pause animation';
  const artwork = (
    <>
      {!ready && <img className="ribbon" src={fallback} width="1536" height="1024" alt="" />}
      <canvas className="sculpture" aria-hidden="true" ref={canvas} />
    </>
  );
  const motionButton = ready && (
    <button type="button" className="motion-switch" aria-label={label}
      title={label} onClick={() => setPaused(value => !value)}>
      <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
    </button>
  );
  return { artwork, motionButton };
}
