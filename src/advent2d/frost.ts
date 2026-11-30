import { rng } from '../scene/rand';

/**
 * Procedural frosted pine bough, drawn as thousands of short needle strokes.
 * Everything is in the bough's own space: it starts at (0, 0) and grows along +x.
 */
export interface Bough {
  needles: string;
  frost: string;
  stems: string;
  /** Bounding box of the drawing. */
  box: { x: number; y: number; w: number; h: number };
}

type P = [number, number];

interface Ctx {
  r: () => number;
  needles: string[];
  frost: string[];
  stems: string[];
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const f = (n: number) => n.toFixed(1);

function grow(c: Ctx, x: number, y: number) {
  if (x < c.minX) c.minX = x;
  if (y < c.minY) c.minY = y;
  if (x > c.maxX) c.maxX = x;
  if (y > c.maxY) c.maxY = y;
}

/** Quadratic curve sampled every `step` px; returns points with their heading. */
function sample(a: P, ctl: P, b: P, step: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(4, Math.round(len / step));
  const out: { p: P; ang: number; t: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const p: P = [u * u * a[0] + 2 * u * t * ctl[0] + t * t * b[0], u * u * a[1] + 2 * u * t * ctl[1] + t * t * b[1]];
    const dx = 2 * u * (ctl[0] - a[0]) + 2 * t * (b[0] - ctl[0]);
    const dy = 2 * u * (ctl[1] - a[1]) + 2 * t * (b[1] - ctl[1]);
    out.push({ p, ang: Math.atan2(dy, dx), t });
  }
  return out;
}

/** One twig: a stem with needles swept forward on both sides, shorter toward the tip. */
function twig(c: Ctx, from: P, ang: number, len: number, bend: number, needleLen: number, depth: number) {
  const { r } = c;
  const to: P = [from[0] + Math.cos(ang) * len, from[1] + Math.sin(ang) * len];
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const ctl: P = [(from[0] + to[0]) / 2 + nx * bend * len, (from[1] + to[1]) / 2 + ny * bend * len];
  c.stems.push(`M${f(from[0])} ${f(from[1])}Q${f(ctl[0])} ${f(ctl[1])} ${f(to[0])} ${f(to[1])}`);

  const pts = sample(from, ctl, to, depth === 0 ? 3.6 : 3.2);
  for (const { p, ang: a, t } of pts) {
    if (t < 0.04) continue;
    const taper = 1 - t * 0.55;
    for (const side of [-1, 1]) {
      if (r() < 0.22) continue;
      const spread = (0.62 + r() * 0.45) * side;
      const nl = needleLen * taper * (0.75 + r() * 0.5);
      const na = a + spread;
      const ex = p[0] + Math.cos(na) * nl;
      const ey = p[1] + Math.sin(na) * nl;
      // A slight curve makes needles read as soft and frosted rather than wiry.
      const cx = p[0] + Math.cos(na - side * 0.25) * nl * 0.55;
      const cy = p[1] + Math.sin(na - side * 0.25) * nl * 0.55;
      c.needles.push(`M${f(p[0])} ${f(p[1])}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`);
      grow(c, ex, ey);
      if (r() < 0.07) {
        const rad = 0.7 + r() * 1.3;
        c.frost.push(`M${f(ex - rad)} ${f(ey)}a${f(rad)} ${f(rad)} 0 1 0 ${f(rad * 2)} 0a${f(rad)} ${f(rad)} 0 1 0 ${f(-rad * 2)} 0`);
      }
    }
  }
  // Tip tuft.
  for (let k = 0; k < 5; k++) {
    const na = ang + (k - 2) * 0.28;
    const nl = needleLen * 0.75;
    const ex = to[0] + Math.cos(na) * nl;
    const ey = to[1] + Math.sin(na) * nl;
    c.needles.push(`M${f(to[0])} ${f(to[1])}L${f(ex)} ${f(ey)}`);
    grow(c, ex, ey);
  }

  if (depth > 0) {
    const count = Math.max(2, Math.round(len / 42));
    for (let i = 0; i < count; i++) {
      const t = 0.14 + (i / count) * 0.78 + (r() - 0.5) * 0.06;
      const { p, ang: a } = pts[Math.min(pts.length - 1, Math.round(t * (pts.length - 1)))];
      const side = i % 2 === 0 ? 1 : -1;
      const sa = a + side * (0.55 + r() * 0.35);
      const sl = len * (0.36 + r() * 0.16) * (1 - t * 0.5);
      twig(c, p, sa, sl, (r() - 0.5) * 0.25 + side * 0.08, needleLen * 0.82, depth - 1);
    }
  }
}

export function bough(seed: number, length: number, bend = 0.12, needleLen = 15): Bough {
  const c: Ctx = { r: rng(seed), needles: [], frost: [], stems: [], minX: 0, minY: 0, maxX: 0, maxY: 0 };
  twig(c, [0, 0], 0, length, bend, needleLen, 2);
  const pad = 6;
  return {
    needles: c.needles.join(''),
    frost: c.frost.join(''),
    stems: c.stems.join(''),
    box: { x: c.minX - pad, y: c.minY - pad, w: c.maxX - c.minX + pad * 2, h: c.maxY - c.minY + pad * 2 },
  };
}
