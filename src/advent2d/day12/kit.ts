/** Shared bits of day 12's opening: easing, seeded randomness, Anthropic's palette, type and small drawings. */

export type Ctx = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const outCubic = (k: number) => 1 - (1 - k) ** 3;
export const inCubic = (k: number) => k ** 3;
export const inOutCubic = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const outExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
export const inExpo = (k: number) => (k <= 0 ? 0 : 2 ** (10 * k - 10));
export const outBack = (k: number) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
/** 1 at `at`, then falling away with the time constant `tau`; 0 before. */
export const hit = (t: number, at: number, tau: number) => (t < at ? 0 : Math.exp(-(t - at) / tau));

/** Seeded random numbers (mulberry32): the edit plays the same way every time. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Anthropic's colours: slate and ivory, clay (Claude's orange), and the soft earth tones around it. */
export const C = {
  ink: '#0d0c0b',
  slate: '#141413',
  slate2: '#1f1e1d',
  slate3: '#30302e',
  cloud: '#87867f',
  ivory: '#faf9f5',
  paper: '#f0eee6',
  oat: '#e3dacc',
  clay: '#d97757',
  clayDeep: '#c6613f',
  clayLight: '#ebaa8f',
  kraft: '#d4a27f',
  manilla: '#ebdbbc',
  sky: '#6a9bcc',
  olive: '#788c5d',
  cactus: '#bcd1ca',
  heather: '#cbcadb',
  fig: '#c46686',
  bridge: '#c0362c',
} as const;

export const SERIF = "'Young Serif', 'Iowan Old Style', Georgia, serif";
export const SANS = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', 'Avenir Next', system-ui, sans-serif";
export const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace";

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

const fits = new Map<string, number>();
/** The largest font size (px) at which `text` fits in maxW × maxH. */
export function fit(g: Ctx, text: string, font: (px: number) => string, maxW: number, maxH: number) {
  const key = `${text}|${font(100)}|${Math.round(maxW)}|${Math.round(maxH)}`;
  let size = fits.get(key);
  if (size === undefined) {
    g.font = font(100);
    size = Math.min(maxH, (100 * maxW) / Math.max(1, g.measureText(text).width));
    fits.set(key, size);
  }
  return size;
}
/** Webfonts arrived: measure again. */
export const refit = () => fits.clear();

/**
 * The spark: rounded rays of uneven length around one centre, in the spirit of Claude's mark.
 * `open` (0..1) grows the rays out of the centre.
 */
export function spark(g: Ctx, x: number, y: number, r: number, rot: number, color: string, alpha = 1, open = 1) {
  if (alpha <= 0.004 || r <= 0.5) return;
  const rnd = rng(1212);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU + (rnd() - 0.5) * 0.22;
    const len = r * (0.6 + 0.4 * rnd()) * open;
    const w = r * (0.1 + 0.045 * rnd());
    if (len < w) continue;
    g.save();
    g.rotate(a);
    g.beginPath();
    g.roundRect(-w * 0.2, -w / 2, len + w * 0.2, w, w / 2);
    g.fill();
    g.restore();
  }
  g.restore();
}

/** One spoke shaped like a teardrop: a point at the centre, round at the end. */
function teardrop(g: Ctx, len: number, w: number) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len - r, -r);
  g.arc(len - r, 0, r, -Math.PI / 2, Math.PI / 2);
  g.closePath();
  g.fill();
}

/** Claude Code's spinner, drawn rather than typed so it looks the same everywhere: · ✢ ✳ ✶ ✻ ✽ */
export const SPIN = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
export function spinner(g: Ctx, kind: number, x: number, y: number, r: number, color: string) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  if (kind === 0) {
    g.beginPath();
    g.arc(0, 0, r * 0.24, 0, TAU);
    g.fill();
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) {
      teardrop(g, r, r * 0.42);
      g.rotate(TAU / 4);
    }
  } else if (kind === 2) {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.roundRect(-r, -r * 0.09, r * 2, r * 0.18, r * 0.09);
      g.fill();
      g.rotate(Math.PI / 4);
    }
  } else if (kind === 3) {
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2;
      const rr = i % 2 ? r * 0.46 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  } else {
    const w = kind === 4 ? r * 0.36 : r * 0.5;
    for (let i = 0; i < 8; i++) {
      teardrop(g, r, w);
      g.rotate(TAU / 8);
    }
  }
  g.restore();
}

/** Text with a light running across it, like Claude Code's "Thinking…". `phase` 0..1 sweeps left to right. */
export function shimmer(g: Ctx, text: string, x: number, y: number, base: string, light: string, phase: number) {
  const w = g.measureText(text).width;
  const left = g.textAlign === 'center' ? x - w / 2 : g.textAlign === 'right' ? x - w : x;
  const grad = g.createLinearGradient(left, 0, left + w, 0);
  const p = lerp(-0.3, 1.3, phase);
  grad.addColorStop(0, base);
  grad.addColorStop(clamp(p - 0.22), base);
  grad.addColorStop(clamp(p), light);
  grad.addColorStop(clamp(p + 0.22), base);
  grad.addColorStop(1, base);
  g.fillStyle = grad;
  g.fillText(text, x, y);
}

/** A soft round light. */
export function glow(g: Ctx, x: number, y: number, r: number, color: string, alpha: number, add = true) {
  if (alpha <= 0.004 || r <= 1) return;
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, `${color}00`);
  g.save();
  if (add) g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= Math.min(1, alpha);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}
