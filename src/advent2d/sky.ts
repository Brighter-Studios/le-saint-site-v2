import { rng } from '../scene/rand';

/**
 * The night sky: stars, snow dust and the silk aurora ribbons. The stars are painted once and only repainted on
 * resize; while motion is on, the ribbons are redrawn every frame so they twist, sway and carry glitter.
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
    width: 0.19,
    strands: 36,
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

/** The stars sit on a still canvas; each ribbon corner has its own, so the stars are never repainted. */
export type SkyLayer = 'stars' | 'tl' | 'br';

export function startSky(canvas: HTMLCanvasElement, layer: SkyLayer) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setMoving() {}, stop() {} };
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

  // Glitter that drifts along each ribbon's silk.
  const motes = RIBBONS.map((rb, i) => {
    const r = rng(90 + i);
    return Array.from({ length: Math.round(rb.strands * 1.6) }, () => ({
      u: r(),
      v: (r() * 2 - 1) * 0.9,
      r: 0.6 + r() * 1.5,
      phase: r() * Math.PI * 2,
      rate: 0.01 + r() * 0.018,
    }));
  });

  const N = 64;
  /**
   * How far each ribbon runs on past its two ends, as a share of the curve. The silk leaves the screen at a slant,
   * so its square-cut end would otherwise swing back into view: the run-out keeps both ends well off screen.
   */
  const RUN = 0.3;
  const centre: [number, number][] = Array.from({ length: N + 1 }, () => [0, 0]);
  const normal: [number, number][] = Array.from({ length: N + 1 }, () => [0, 0]);

  const drawRibbon = (rb: Ribbon, t: number, k0: number, ms: (typeof motes)[number]) => {
    const S = Math.min(w, h);
    // On portrait screens the ribbons sweep across the doors: keep them quieter there.
    const narrow = w < 700;
    const k = k0 * (narrow ? 0.55 : 1);
    const pts = rb.pts.map(([x, y], i) => {
      const s = Math.sin(t * rb.speed + rb.phase + i * 1.7);
      const c = Math.cos(t * rb.speed * 0.8 + rb.phase + i * 2.3);
      return [(x + s * rb.sway) * w, (y + c * rb.sway) * h] as [number, number];
    });
    // Past either end, the curve carries straight on along its end tangent (a cubic's is 3 × the last leg).
    const curve = (u: number): [number, number] => {
      if (u < 0) return [pts[0][0] + 3 * (pts[1][0] - pts[0][0]) * u, pts[0][1] + 3 * (pts[1][1] - pts[0][1]) * u];
      if (u > 1) {
        const e = u - 1;
        return [pts[3][0] + 3 * (pts[3][0] - pts[2][0]) * e, pts[3][1] + 3 * (pts[3][1] - pts[2][1]) * e];
      }
      return cubic(pts, u);
    };
    for (let i = 0; i <= N; i++) {
      const u = -RUN + ((1 + 2 * RUN) * i) / N;
      const p = curve(u);
      const q = curve(u + 0.01);
      const pp = curve(u - 0.01);
      const dx = q[0] - pp[0];
      const dy = q[1] - pp[1];
      const l = Math.hypot(dx, dy) || 1;
      centre[i] = p;
      normal[i] = [-dy / l, dx / l];
    }
    const half = (rb.width * S) / 2;
    // The ribbon twists along its length: where cos crosses zero the silk turns edge-on.
    const twist = (u: number) => Math.cos(u * 4.2 - t * rb.speed * 1.6 + rb.phase) * 0.75 + 0.25 * Math.sin(u * 9 + t * 0.4);
    const at = (u: number, v: number): [number, number] => {
      const f = u * N;
      const i = Math.min(N - 1, Math.floor(f));
      const g = f - i;
      const cx = centre[i][0] + (centre[i + 1][0] - centre[i][0]) * g;
      const cy = centre[i][1] + (centre[i + 1][1] - centre[i][1]) * g;
      const tw = twist(u) * half * v;
      return [cx + normal[i][0] * tw, cy + normal[i][1] * tw];
    };
    const head = centre[0];
    const tail = centre[N];
    const g = ctx.createLinearGradient(head[0], head[1], tail[0], tail[1]);
    rb.colors.forEach((c, i) => g.addColorStop(i / Math.max(1, rb.colors.length - 1), c));

    // Soft body of the band; wider, fainter passes stand in for a blur glow, which would cost too much per frame.
    ctx.fillStyle = g;
    for (const [spread, a] of [
      [1.9, 0.045],
      [1.35, 0.07],
      [1, 0.15],
    ]) {
      ctx.globalAlpha = a * rb.alpha * k;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const [x, y] = at(i / N, spread);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = N; i >= 0; i--) {
        const [x, y] = at(i / N, -spread);
        ctx.lineTo(x, y);
      }
      ctx.fill();
    }

    // Silk strands: faint inner threads, bright hems. Phones get half the threads.
    ctx.strokeStyle = g;
    const strands = narrow ? Math.ceil(rb.strands / 2) : rb.strands;
    for (let s = 0; s < strands; s++) {
      const v = (s / (strands - 1)) * 2 - 1;
      const edge = Math.abs(v);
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

    // A sheen travelling along the ribbon.
    const [sx, sy] = at((t * rb.speed * 0.12 + rb.phase * 0.1) % 1, 0);
    const sr = half * 2.6;
    const sh = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
    sh.addColorStop(0, 'rgba(255,230,250,0.24)');
    sh.addColorStop(1, 'rgba(255,230,250,0)');
    ctx.globalAlpha = rb.alpha * k;
    ctx.fillStyle = sh;
    ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);

    // Glitter flowing along the silk, fading in and out at the ends.
    for (const m of ms) {
      const u = (m.u + t * m.rate) % 1;
      const [x, y] = at(u, m.v);
      const blink = 0.5 + 0.5 * Math.sin(t * 2.2 + m.phase);
      const d = m.r * (5 + blink * 3);
      ctx.globalAlpha = (0.25 + blink * 0.75) * rb.alpha * k * Math.sin(u * Math.PI);
      ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d);
    }
  };

  let t = T;
  const drawRibbons = () => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    const list = layer === 'tl' ? RIBBONS.slice(0, 2) : RIBBONS.slice(2);
    list.forEach((rb) => drawRibbon(rb, t, 1, motes[RIBBONS.indexOf(rb)]));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  const draw = () => {
    if (layer !== 'stars') {
      drawRibbons();
      return;
    }
    ctx.globalCompositeOperation = 'lighter';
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

  // The ribbons are alive while motion is on: they twist, sway and carry their glitter. The stars stay painted.
  let raf = 0;
  let last = 0;
  const loop = (now: number) => {
    // Clamped so a tab coming back from the background does not jump.
    t += Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    drawRibbons();
    raf = requestAnimationFrame(loop);
  };
  return {
    setMoving(on: boolean) {
      if (layer === 'stars' || on === raf > 0) return;
      if (on) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
