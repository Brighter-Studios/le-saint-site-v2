import { rng } from '../scene/rand';

/**
 * The animated night: twinkling stars, drifting snow dust and the silk aurora ribbons, all on one canvas.
 * `pointer` is the smoothed parallax position in [-1, 1], written by the page.
 */
export interface Pointer {
  x: number;
  y: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  speed: number;
  phase: number;
  cross: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  a: number;
}

/** A ribbon is a centre curve (cubic, in viewport fractions) with a twisting width. */
interface Ribbon {
  pts: [number, number][];
  /** Width as a fraction of the viewport's short side. */
  width: number;
  strands: number;
  /** How far the control points sway, in fraction of the viewport. */
  sway: number;
  speed: number;
  phase: number;
  alpha: number;
  colors: string[];
  depth: number;
}

const RIBBONS: Ribbon[] = [
  {
    // Top left: rises out of the left edge and leaves through the top.
    pts: [
      [-0.06, 0.6],
      [0.06, 0.34],
      [0.14, 0.2],
      [0.34, -0.04],
    ],
    width: 0.15,
    strands: 34,
    sway: 0.025,
    speed: 0.22,
    phase: 0,
    alpha: 1,
    colors: ['#6f8dff', '#a98bff', '#f39ad8', '#ffe1f4'],
    depth: 18,
  },
  {
    pts: [
      [-0.04, 0.44],
      [0.08, 0.3],
      [0.1, 0.08],
      [0.24, -0.06],
    ],
    width: 0.05,
    strands: 14,
    sway: 0.03,
    speed: 0.3,
    phase: 2.1,
    alpha: 0.55,
    colors: ['#8fb2ff', '#c9a6ff', '#ffb6e3'],
    depth: 12,
  },
  {
    // Bottom right: sweeps up from the floor toward the right edge.
    pts: [
      [0.5, 1.06],
      [0.74, 0.92],
      [0.86, 0.66],
      [1.06, 0.6],
    ],
    width: 0.15,
    strands: 32,
    sway: 0.022,
    speed: 0.19,
    phase: 1.3,
    alpha: 0.9,
    colors: ['#ff9fd6', '#b58dff', '#7d9dff', '#e8e4ff'],
    depth: 22,
  },
  {
    pts: [
      [0.78, 0.5],
      [0.88, 0.44],
      [0.96, 0.36],
      [1.06, 0.4],
    ],
    width: 0.04,
    strands: 10,
    sway: 0.02,
    speed: 0.25,
    phase: 4,
    alpha: 0.45,
    colors: ['#f6a1dc', '#b693ff'],
    depth: 10,
  },
];

function cubic(p: [number, number][], t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}

export function startSky(canvas: HTMLCanvasElement, pointer: Pointer, opts: { still: boolean }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0;
  let h = 0;
  let dpr = 1;
  let stars: Star[] = [];
  let flakes: Flake[] = [];
  let raf = 0;
  const start = performance.now();
  // Fade everything in on first paint.
  const intro = opts.still ? 0 : 1400;

  // Pre-rendered glow sprite for snow and bright stars.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const sg = sprite.getContext('2d')!;
  const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(244,228,255,0.85)');
  grad.addColorStop(0.45, 'rgba(196,166,255,0.22)');
  grad.addColorStop(1, 'rgba(160,120,255,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 64, 64);

  const seed = () => {
    const r = rng(2026);
    const count = Math.round((w * h) / 4200);
    stars = Array.from({ length: count }, () => {
      const big = r() < 0.06;
      return {
        x: r() * w,
        y: r() * h,
        r: big ? 1.1 + r() * 0.9 : 0.35 + r() * 0.75,
        a: 0.35 + r() * 0.65,
        speed: 0.4 + r() * 1.6,
        phase: r() * Math.PI * 2,
        cross: big && r() < 0.5,
      };
    });
    const fr = rng(1224);
    flakes = Array.from({ length: Math.round(Math.min(70, w / 22)) }, () => ({
      x: fr() * w,
      y: fr() * h,
      r: 0.6 + fr() * 1.8,
      vy: 6 + fr() * 14,
      drift: 6 + fr() * 16,
      phase: fr() * Math.PI * 2,
      a: 0.25 + fr() * 0.5,
    }));
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    seed();
    if (opts.still) draw(start + 4000, 0);
  };

  const drawRibbon = (rb: Ribbon, t: number, k0: number) => {
    const S = Math.min(w, h);
    // On portrait screens the ribbons sweep across the doors: keep them quieter there.
    const k = k0 * (w < 700 ? 0.55 : 1);
    const ox = pointer.x * rb.depth;
    const oy = pointer.y * rb.depth * 0.6;
    const pts = rb.pts.map(([x, y], i) => {
      const s = Math.sin(t * rb.speed + rb.phase + i * 1.7);
      const c = Math.cos(t * rb.speed * 0.8 + rb.phase + i * 2.3);
      return [(x + s * rb.sway) * w + ox, (y + c * rb.sway) * h + oy] as [number, number];
    });
    const N = 48;
    const centre: [number, number][] = [];
    const normal: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = cubic(pts, u);
      const q = cubic(pts, Math.min(1, u + 0.01));
      const pp = cubic(pts, Math.max(0, u - 0.01));
      const dx = q[0] - pp[0];
      const dy = q[1] - pp[1];
      const l = Math.hypot(dx, dy) || 1;
      centre.push(p);
      normal.push([-dy / l, dx / l]);
    }
    const half = (rb.width * S) / 2;
    // The twist travels along the ribbon: where cos crosses zero the silk turns edge-on.
    const twist = (u: number) => Math.cos(u * 4.2 - t * rb.speed * 1.6 + rb.phase) * 0.75 + 0.25 * Math.sin(u * 9 + t * 0.4);
    const head = centre[0];
    const tail = centre[N];
    const g = ctx.createLinearGradient(head[0], head[1], tail[0], tail[1]);
    rb.colors.forEach((c, i) => g.addColorStop(i / Math.max(1, rb.colors.length - 1), c));

    // Soft body of the band.
    ctx.globalAlpha = 0.17 * rb.alpha * k;
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(190,140,255,0.55)';
    ctx.shadowBlur = 36;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const tw = twist(i / N) * half;
      const x = centre[i][0] + normal[i][0] * tw;
      const y = centre[i][1] + normal[i][1] * tw;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = N; i >= 0; i--) {
      const tw = twist(i / N) * half;
      ctx.lineTo(centre[i][0] - normal[i][0] * tw, centre[i][1] - normal[i][1] * tw);
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // Silk strands: edges catch the most light.
    ctx.strokeStyle = g;
    for (let s = 0; s < rb.strands; s++) {
      const v = (s / (rb.strands - 1)) * 2 - 1;
      const edge = Math.abs(v);
      // Silk reads as a smooth sheet: faint inner threads, bright hems.
      ctx.globalAlpha = (0.05 + edge ** 6 * 0.75) * rb.alpha * k;
      ctx.lineWidth = edge > 0.92 ? 1.4 : 0.7;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const ripple = Math.sin(u * 6 + t * 0.9 + s * 0.12) * 1.2;
        const tw = twist(u) * half * v + ripple;
        const x = centre[i][0] + normal[i][0] * tw;
        const y = centre[i][1] + normal[i][1] * tw;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // A sheen that runs along the ribbon.
    const sheenU = (t * rb.speed * 0.12 + rb.phase * 0.1) % 1;
    const si = Math.round(sheenU * N);
    const sp = centre[si];
    const sr = half * 2.6;
    const sh = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], sr);
    sh.addColorStop(0, 'rgba(255,230,250,0.22)');
    sh.addColorStop(1, 'rgba(255,230,250,0)');
    ctx.globalAlpha = rb.alpha * k;
    ctx.fillStyle = sh;
    ctx.fillRect(sp[0] - sr, sp[1] - sr, sr * 2, sr * 2);
  };

  const draw = (now: number, dt: number) => {
    const t = (now - start) / 1000;
    const k = intro ? Math.min(1, (now - start) / intro) : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const sx = pointer.x * 6;
    const sy = pointer.y * 4;
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.phase);
      const a = s.a * tw * k;
      const x = s.x + sx;
      const y = s.y + sy;
      if (s.r > 1.05) {
        const d = s.r * 7;
        ctx.globalAlpha = a * 0.8;
        ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
        if (s.cross) {
          ctx.globalAlpha = a * 0.55;
          ctx.fillStyle = '#f4e9ff';
          const L = s.r * 6 * (0.7 + tw * 0.5);
          ctx.fillRect(x - L, y - 0.35, L * 2, 0.7);
          ctx.fillRect(x - 0.35, y - L, 0.7, L * 2);
        }
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#efe6ff';
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const rb of RIBBONS) drawRibbon(rb, t, k);

    for (const fl of flakes) {
      fl.y += fl.vy * dt;
      if (fl.y > h + 10) {
        fl.y = -10;
        fl.x = Math.random() * w;
      }
      const x = fl.x + Math.sin(t * 0.5 + fl.phase) * fl.drift + pointer.x * 10;
      const d = fl.r * 6;
      ctx.globalAlpha = fl.a * k;
      ctx.drawImage(sprite, x - d / 2, fl.y + pointer.y * 6 - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(now, dt);
    raf = requestAnimationFrame(loop);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  if (!opts.still) raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
