// A short noise transient excites the resin shell and the surface it strikes.
// Each mode is [frequency, decay time, relative level]. No audio files are fetched.
const surfaces = {
  felt: [[164,.021,.13],[423,.011,.12],[815,.006,.09],[1750,.004,.17],[3170,.004,.2]],
  rail: [[265,.016,.12],[784,.011,.19],[1310,.007,.2],[2340,.006,.15],[3300,.005,.12]],
  dice: [[1220,.006,.09],[2750,.005,.16],[4160,.004,.21],[6180,.003,.13]],
};

export function impactSamples(surface, sampleRate, pitch, random=Math.random) {
  const samples = new Float32Array(Math.ceil(sampleRate*.16));
  const modes = surfaces[surface].map(([freq,decay,level])=>({
    omega:2*Math.PI*freq*pitch/sampleRate, fall:Math.exp(-1/(sampleRate*decay)), level,
  }));
  let noise = 0, peak = 0;
  const reflection = Math.round((.006+random()*.005)*sampleRate);
  for (let i=0;i<samples.length;i++) {
    const t = i/sampleRate;
    const white = random()*2-1;
    noise += (white-noise)*(surface==='felt' ? .26 : .56);
    const grain = surface==='dice' ? white-noise*.45 : noise;
    let value = (grain*1.25 + white*.26)*Math.exp(-t*245);
    value += noise*.21*Math.exp(-t*56);
    for (const mode of modes) {
      value += Math.sin(mode.omega*i)*mode.level;
      mode.level *= mode.fall;
    }
    if (i>=reflection) value += samples[i-reflection]*.29;
    if (i>=reflection*3) value += samples[i-reflection*3]*.11;
    samples[i] = value*Math.min(1,t*12000)*Math.min(1,(samples.length-1-i)/64);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  return samples.map(x=>x/peak);
}

export function diceAudio() {
  let context, master, last = -1;
  const clips = new Map();
  function enable() {
    try {
      if (!context) {
        context = new AudioContext({latencyHint:'interactive'});
        master = context.createGain();
        master.connect(context.destination);
      }
      master.gain.value = .43;
      if (context.state==='suspended') context.resume().catch(()=>{});
      return true;
    } catch { return false; }
  }
  function hit(kind, force, position) {
    if (!context || context.state!=='running' || !master.gain.value || document.hidden) return;
    const now = context.currentTime;
    if (now-last<.024) return;
    last = now;
    const key = kind+Math.floor(Math.random()*4);
    if (!clips.has(key)) {
      const samples = impactSamples(kind,context.sampleRate,.93+Math.random()*.14);
      const clip = context.createBuffer(1,samples.length,context.sampleRate);
      clip.copyToChannel(samples,0);
      clips.set(key,clip);
    }
    const source = context.createBufferSource();
    source.buffer = clips.get(key);
    source.playbackRate.value = .89+Math.random()*.24;
    const gain = context.createGain();
    gain.gain.value = Math.min(1,Math.pow(force/17,.77));
    source.connect(gain);
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = Math.max(-1,Math.min(1,position*.82));
      gain.connect(pan).connect(master);
    } else gain.connect(master);
    source.start();
  }
  return {
    enable, hit,
    mute() { if (master) master.gain.value = 0; },
    dispose() {
      context?.close().catch(()=>{});
      context = master = null;
      clips.clear();
      last = -1;
    },
  };
}
