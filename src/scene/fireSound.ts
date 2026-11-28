/** Procedural wood-fire ambience (low rumble + random crackles), no audio file needed. */
export function startFireSound(): () => void {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
  master.connect(ctx.destination);

  // Brown noise rumble.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  const rumble = ctx.createBufferSource();
  rumble.buffer = buf;
  rumble.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const rg = ctx.createGain();
  rg.gain.value = 0.55;
  rumble.connect(lp).connect(rg).connect(master);
  rumble.start();

  // Crackles: short filtered noise bursts at irregular intervals.
  let timer: ReturnType<typeof setTimeout>;
  const crackle = () => {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const t = ctx.currentTime + k * (0.02 + Math.random() * 0.06);
      const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
      const src = ctx.createBufferSource();
      src.buffer = b;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1800 + Math.random() * 2600;
      hp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = 0.15 + Math.random() * 0.45;
      src.connect(hp).connect(g).connect(master);
      src.start(t);
    }
    timer = setTimeout(crackle, 60 + Math.random() * Math.random() * 900);
  };
  crackle();

  return () => {
    clearTimeout(timer);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    setTimeout(() => void ctx.close(), 500);
  };
}
