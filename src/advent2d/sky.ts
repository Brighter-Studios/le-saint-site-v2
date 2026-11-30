import { rng } from '../scene/rand';

/**
 * The night sky: stars, snow dust and the silk aurora ribbons. Everything is painted once and only repainted on
 * resize; motion comes from CSS moving the finished canvases (see motion.css).
 */
interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  phase: number;
  cross: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  a: number;
}

/** A ribbon is a centre curve (cubic, in viewport fractions) with a twisting width. */
interface Ribbon {
  pts: [number, number][];
  /** Width as a fraction of the viewport's short side. */
  width: number;
  strands: number;
  /** How far the control points are nudged, in fraction of the viewport. */
  sway: number;
  speed: number;
  phase: number;
  alpha: number;
  colors: string[];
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

/** The moment of the ribbons' motion that gets painted. */
const T = 4;

/** The stars sit on a still full-screen canvas; each ribbon corner has its own, so CSS can move it. */
export type SkyLayer = 'stars' | 'tl' | 'br';

export function startSky(canvas: HTMLCanvasElement, layer: SkyLayer) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0;
  let h = 0;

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
    const stars: Star[] = Array.from({ length: count }, () => {
      const big = r() < 0.06;
      const x = r() * w;
      const y = r() * h;
      const radius = big ? 1.1 + r() * 0.9 : 0.35 + r() * 0.75;
      return { x, y, r: radius, a: 0.35 + r() * 0.65, phase: r() * Math.PI * 2, cross: big && r() < 0.5 };
    });
    const fr = rng(1224);
    const flakes: Flake[] = Array.from({ length: Math.round(Math.min(70, w / 22)) }, () => ({
      x: fr() * w,
      y: fr() * h,
      r: 0.6 + fr() * 1.8,
      a: 0.25 + fr() * 0.5,
    }));
    return { stars, flakes };
  };

  const drawRibbon = (rb: Ribbon, t: number, k0: number) => {
    const S = Math.min(w, h);
    // On portrait screens the ribbons sweep across the doors: keep them quieter there.
    const k = k0 * (w < 700 ? 0.55 : 1);
    const pts = rb.pts.map(([x, y], i) => {
      const s = Math.sin(t * rb.speed + rb.phase + i * 1.7);
      const c = Math.cos(t * rb.speed * 0.8 + rb.phase + i * 2.3);
      return [(x + s * rb.sway) * w, (y + c * rb.sway) * h] as [number, number];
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
    // The ribbon twists along its length: where cos crosses zero the silk turns edge-on.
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

    // A sheen caught partway along the ribbon.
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

  const draw = () => {
    ctx.globalCompositeOperation = 'lighter';
    if (layer !== 'stars') {
      for (const rb of layer === 'tl' ? RIBBONS.slice(0, 2) : RIBBONS.slice(2)) drawRibbon(rb, T, 1);
      return;
    }
    const { stars, flakes } = seed();

    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(s.phase);
      const a = s.a * tw;
      if (s.r > 1.05) {
        const d = s.r * 7;
        ctx.globalAlpha = a * 0.8;
        ctx.drawImage(sprite, s.x - d / 2, s.y - d / 2, d, d);
        if (s.cross) {
          ctx.globalAlpha = a * 0.55;
          ctx.fillStyle = '#f4e9ff';
          const L = s.r * 6 * (0.7 + tw * 0.5);
          ctx.fillRect(s.x - L, s.y - 0.35, L * 2, 0.7);
          ctx.fillRect(s.x - 0.35, s.y - L, 0.7, L * 2);
        }
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#efe6ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const fl of flakes) {
      const d = fl.r * 6;
      ctx.globalAlpha = fl.a;
      ctx.drawImage(sprite, fl.x - d / 2, fl.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  const resize = () => {
    // The ribbons are soft: a lighter bitmap is enough for them.
    const dpr = Math.min(window.devicePixelRatio || 1, layer === 'stars' ? 2 : 1.5);
    // Geometry is in sky coordinates, whatever part of the sky this canvas covers.
    const sky = canvas.parentElement!;
    const nw = sky.clientWidth;
    const nh = sky.clientHeight;
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, -canvas.offsetLeft * dpr, -canvas.offsetTop * dpr);
    draw();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  return () => ro.disconnect();
}
