/**
 * Shared bits of day 13's opening: easing, seeded randomness, the palettes (ChatGPT's interface, and the effort
 * colours of Codex and Claude as Clawd and clawd-bar show them), type and small drawings.
 */

export type Ctx = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (k: number) => k * k * (3 - 2 * k);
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

/** A quick hash of two numbers to 0..1, for per-cell flicker that changes with the frame. */
export function hash(x: number, y: number) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

/** ChatGPT's dark interface and its green. */
export const O = {
  black: '#000000',
  ink: '#0d0d0d',
  night: '#171717',
  page: '#212121',
  field: '#303030',
  line: '#424242',
  mute: '#8f8f8f',
  soft: '#b4b4b4',
  text: '#ececec',
  white: '#ffffff',
  green: '#10a37f',
  greenLight: '#19c37d',
  greenDeep: '#0b6e57',
  mint: '#7ef0c5',
} as const;

/** Codex's efforts as Clawd wears them (serpantinum-addons, payload/clawd/js/effort.mjs). */
export const CODEX = {
  light: '#FFFFFF',
  medium: '#ACFFD8',
  high: '#0093FF',
  xhigh: '#FF6363',
  max: '#FFD34D',
  maxLight: '#FFF2B8',
  ultra: '#7A5CFF',
  /** The space of ultra: its stars, and the nebula's sky and clouds (tint.frag, mode 5). */
  stars: ['#9B7BFF', '#6FB6FF'],
  skyLow: '#17125a',
  skyHigh: '#4d21a3',
  cloudA: '#336bff',
  cloudB: '#bd61ff',
} as const;

/** Claude's efforts on the bar (clawd-bar, hooks/register.tsx and clawd-bar-desktop). */
export const BAR = {
  low: '#FFD60A',
  medium: '#4EBA65',
  high: '#B1B9F9',
  xhigh: '#AF87FF',
  /** low: the strike. */
  bolt: '#FFFFFF',
  /** medium: the ripple. */
  calm: '#D9F5E0',
  /** high: the ruler and its cursor. */
  tick: '#9BF6FF',
  cursor: '#E0F7FF',
  /** xhigh: the glint and the shimmer. */
  glint: '#E8DAFF',
  shimmer: '#D0B4FF',
  /** ultracode: the label, the comet and the surge. */
  ultra: '#9BF6FF',
  hot: '#7DF9FF',
  surge: '#4CC9F0',
} as const;
/** max on the bar: light pastel segments, as the old ultrathink shimmer. */
export const BAR_RAINBOW = ['#FF8A8A', '#FFB070', '#FFE27A', '#8FE3A0', '#8CC8FF', '#A7A7FF', '#CF9BFF'] as const;
/** The indicators under the bar, one colour each. */
export const INFO = {
  model: '#AF87FF',
  limit: '#FFD60A',
  context: '#8CC8FF',
  cost: '#FFFFFF',
  agents: '#FF8AC8',
} as const;

/** Claude's efforts as Clawd wears them (effort.mjs): flat, a glint (xhigh), flowing light colours (max), electric (ultracode). */
export const PET = {
  low: '#FFC107',
  medium: '#4EBA65',
  high: '#B1B9F9',
  xhigh: '#AF87FF',
  max: '#FFB38A',
  ultracode: '#9BF6FF',
} as const;
/** Claude Code's six light colours, flowing through Clawd on max. */
export const PET_RAINBOW = ['#FF9E7A', '#FFD966', '#8FE3A0', '#9BD3FF', '#C9B5FF', '#FF9CB0'] as const;

export const DISPLAY = "'Roboto Flex Variable', 'Roboto Flex', 'Helvetica Neue', Arial, sans-serif";
export const UI = "ui-sans-serif, -apple-system, system-ui, 'Segoe UI', Helvetica, Arial, sans-serif";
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

export const hexRgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
/** Mixes two #rrggbb colours. */
export function mix(a: string, b: string, k: number) {
  const x = hexRgb(a);
  const y = hexRgb(b);
  const c = [0, 1, 2].map((i) => Math.round(lerp(x[i], y[i], clamp(k))));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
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

/**
 * A knot of six rounded links turning around one centre, in the spirit of OpenAI's mark rather than a copy of it.
 * `draw` (0..1) traces the links in.
 */
export function knot(g: Ctx, x: number, y: number, r: number, rot: number, color: string, alpha = 1, draw = 1) {
  if (alpha <= 0.004 || r <= 1 || draw <= 0) return;
  const w = r * 0.5;
  const h = r * 1.04;
  const perimeter = 2 * (h - w) + Math.PI * w;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = r * 0.14;
  g.lineCap = 'round';
  if (draw < 1) g.setLineDash([perimeter * draw, perimeter]);
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * TAU) / 6);
    g.translate(r * 0.36, -r * 0.1);
    g.rotate(0.52);
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, w / 2);
    g.stroke();
    g.restore();
  }
  g.setLineDash([]);
  g.restore();
}

/** A four-point glint, as on max. */
export function glint(g: Ctx, x: number, y: number, r: number, color: string, alpha = 1, rot = 0) {
  if (alpha <= 0.004 || r <= 0.5) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    const b = a + TAU / 8;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    g.lineTo(Math.cos(b) * r * 0.18, Math.sin(b) * r * 0.18);
  }
  g.closePath();
  g.fill();
  g.restore();
}

/** Text with a light running across it, like ChatGPT's "Thinking". `phase` 0..1 sweeps left to right. */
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

/* ------------------------------------------------------------------ Clawd, the pet */

/**
 * Clawd as Serpantinum's pet draws him: a flat block 12 × 8 with two eyes, an arm on each side and four short legs,
 * 18 units wide and 10 tall. While an agent works his body takes the colour of its effort.
 */
export const PET_W = 18;
export const PET_H = 10;
const LEGS = [4, 6, 11, 13];
const EYES = [5, 12];

export interface PetLook {
  /** 0 flat, 1 a white glint sweeping (xhigh), 2 Claude Code's light colours flowing (max), 3 electric (ultracode). */
  mode: 0 | 1 | 2 | 3;
  color: string;
}

export interface PetPose {
  /** Centre, in px. */
  x: number;
  /** Ground line under the feet, in px. */
  y: number;
  /** One unit, in px. */
  unit: number;
  sx?: number;
  sy?: number;
  /** How far each arm is raised, in units. */
  arms?: readonly [number, number];
  /** 0..1, legs folded up (in the air). */
  tuck?: number;
  /** 0..1, eyes closed. */
  blink?: number;
}

const PET_TONES = PET_RAINBOW.map(hexRgb);
function petRainbow(k: number) {
  const f = (((k % 1) + 1) % 1) * PET_TONES.length;
  const i = Math.floor(f);
  const a = PET_TONES[i];
  const b = PET_TONES[(i + 1) % PET_TONES.length];
  const m = smooth(f - i);
  return `rgb(${Math.round(lerp(a[0], b[0], m))}, ${Math.round(lerp(a[1], b[1], m))}, ${Math.round(lerp(a[2], b[2], m))})`;
}

/** Draws Clawd; `time` (s) moves the glint, the colours and the sparks of his effort. */
export function drawPet(g: Ctx, p: PetPose, look: PetLook, time: number) {
  const sx = p.sx ?? 1;
  const sy = p.sy ?? 1;
  const [armL, armR] = p.arms ?? [0, 0];
  const legH = 2 - 1.1 * (p.tuck ?? 0);
  const fx = p.unit * sx;
  const fy = p.unit * sy;
  const X = (u: number) => p.x + (u - 9) * fx;
  const Y = (v: number) => p.y + (v - 10) * fy;
  const cells: [number, number, number, number][] = [];
  for (let y = 0; y < 8; y++) for (let x = 3; x < 15; x++) cells.push([x, y, 1, 1]);
  for (const [ax, lift] of [
    [1, armL],
    [2, armL],
    [15, armR],
    [16, armR],
  ] as const)
    for (let y = 4; y < 6; y++) cells.push([ax, y - lift, 1, 1]);
  for (const x of LEGS) cells.push([x, 8, 1, legH]);

  const n = Math.floor(time * 18);
  const flash = look.mode === 3 && hash(Math.floor(time * 10), 5) > 0.93;
  const bolt = (time * 0.9 * (PET_W + 6)) % (PET_W + 6) - 3;
  for (const [x, y, w, h] of cells) {
    let c = look.color;
    if (look.mode === 1) {
      const band = Math.abs((x + y * 0.6) / (PET_W * 1.6) - ((time * 0.9) % 1) * 1.6 + 0.3);
      if (band < 0.08) c = mix(look.color, '#ffffff', ((0.08 - band) / 0.08) * 0.9);
    } else if (look.mode === 2) {
      c = petRainbow((x + y) / 22 - time * 0.9);
    } else if (look.mode === 3) {
      const jag = Math.floor(hash(y, n) * 3) - 1;
      if (hash(x + n * 0.37, y - n * 0.71) > 0.9 || Math.abs(x - bolt - jag) < 0.5 || flash) c = '#ffffff';
    }
    g.fillStyle = c;
    // A hair wider, so the cells never show a seam.
    g.fillRect(X(x) - 0.3, Y(y) - 0.3, w * fx + 0.6, h * fy + 0.6);
  }
  // Eyes, which close to a line when he blinks.
  const eh = 2 * (1 - 0.86 * (p.blink ?? 0));
  g.fillStyle = '#000000';
  for (const e of EYES) g.fillRect(X(e), Y(3 - eh / 2), fx, eh * fy);
}
