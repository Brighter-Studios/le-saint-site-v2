import { rng } from '../scene/rand';

/** Paris midnight on 12 December 2026 (December is always UTC+1). Pushed back from the 5th on day 4. */
export const CHALET_OPENS_AT = Date.UTC(2026, 11, 12) - 3600_000;

interface Flake {
  x: number;
  y: number;
  /** Depth: 0 far away, 1 right against the lens. */
  z: number;
  r: number;
  phase: number;
  sway: number;
}

/** A soft round dot, drawn once and stamped for every flake. */
function sprite(size: number, hardness: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(hardness, 'rgba(236,244,255,0.85)');
  grad.addColorStop(1, 'rgba(210,228,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * Falling snow in three depths: fine far flakes, mid flakes, and a few large out-of-focus ones close to the
 * camera. A slow gust bends them all together. Returns a cleanup; `isActive` pauses it off screen.
 */
export function startSnow(canvas: HTMLCanvasElement, opts: { still: boolean; isActive: () => boolean }) {
  const ctx = canvas.getContext('2d')!;
  const sharp = sprite(32, 0.35);
  const soft = sprite(64, 0.05);
  const r = rng(2026);
  let w = 0;
  let h = 0;
  let flakes: Flake[] = [];

  const make = (spawnTop: boolean): Flake => {
    const z = Math.pow(r(), 1.8);
    return {
      x: r() * w,
      y: spawnTop ? -20 - r() * 60 : r() * h,
      z,
      r: 0.7 + z * z * 5.5 + (z > 0.88 ? r() * 9 : 0),
      phase: r() * Math.PI * 2,
      sway: 0.4 + r() * 1.2,
    };
  };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(320, Math.round((w * h) / 6500));
    flakes = Array.from({ length: count }, () => make(false));
  };

  const draw = (t: number, dt: number) => {
    ctx.clearRect(0, 0, w, h);
    const gust = Math.sin(t * 0.00017) * 0.6 + Math.sin(t * 0.00041 + 1.3) * 0.4;
    const wind = 14 + gust * 38;
    for (const f of flakes) {
      const speed = 16 + f.z * 82;
      f.y += speed * dt;
      f.x += (wind * (0.35 + f.z) + Math.sin(t * 0.001 * f.sway + f.phase) * (8 + f.z * 22)) * dt;
      if (f.y - f.r > h) Object.assign(f, make(true));
      if (f.x - f.r > w) f.x -= w + f.r * 2;
      else if (f.x + f.r < 0) f.x += w + f.r * 2;

      const near = f.r > 6;
      const size = f.r * (near ? 2.6 : 2);
      ctx.globalAlpha = near ? 0.16 + (1 - f.z) * 0.4 : 0.35 + f.z * 0.55;
      ctx.drawImage(near ? soft : sharp, f.x - size / 2, f.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  };

  const ro = new ResizeObserver(() => {
    resize();
    if (opts.still) draw(0, 0);
  });
  ro.observe(canvas);
  resize();

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!opts.isActive() || document.hidden) return;
    draw(now, dt);
  };
  if (opts.still) draw(0, 0);
  else raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}

/** Feathery ice ferns growing in from the edges, like frost on a window pane. Drawn once per size. */
export function drawFrost(canvas: HTMLCanvasElement) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const r = rng(51);
  const unit = Math.min(w, h);

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgb(232 242 255)';
  ctx.shadowColor = 'rgb(170 205 255 / 0.9)';

  const branch = (x: number, y: number, ang: number, len: number, depth: number) => {
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    ctx.globalAlpha = 0.08 + depth * 0.05;
    ctx.lineWidth = 0.4 + depth * 0.35;
    ctx.shadowBlur = depth >= 2 ? depth * 2 : 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    if (depth === 0) return;
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1) + (r() - 0.5) * 0.08;
      const px = x + (ex - x) * t;
      const py = y + (ey - y) * t;
      const sub = len * (0.22 + r() * 0.16) * (1 - t * 0.6);
      // Ice grows on a hexagonal lattice: side branches leave at about sixty degrees.
      branch(px, py, ang + Math.PI / 3 + (r() - 0.5) * 0.2, sub, depth - 1);
      branch(px, py, ang - Math.PI / 3 + (r() - 0.5) * 0.2, sub, depth - 1);
    }
  };

  // Seeds along every edge, denser in the corners, all pointing inward.
  const edges: [number, number, number][] = [];
  const along = (count: number, at: (t: number) => [number, number], inward: number) => {
    for (let i = 0; i < count; i++) {
      // Bias the seeds toward both ends of the edge.
      const u = r();
      const t = u < 0.5 ? Math.pow(u * 2, 2.2) / 2 : 1 - Math.pow((1 - u) * 2, 2.2) / 2;
      const [x, y] = at(t);
      edges.push([x, y, inward + (r() - 0.5) * 1.3]);
    }
  };
  const k = Math.max(12, Math.round((w + h) / 90));
  along(k, (t) => [t * w, 0], Math.PI / 2);
  along(k, (t) => [t * w, h], -Math.PI / 2);
  along(Math.round(k * 0.6), (t) => [0, t * h], 0);
  along(Math.round(k * 0.6), (t) => [w, t * h], Math.PI);

  for (const [x, y, a] of edges) branch(x, y, a, unit * (0.05 + r() * 0.09), 3);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}
