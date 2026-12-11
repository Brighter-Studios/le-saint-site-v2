/*
 * Day 12: an edit cut on a beat (150 bpm, a beat every 400 ms) that ends with Clawd, the little mascot of
 * Claude Code, in Anthropic's colours. Every frame is a pure function of the time, drawn on a 2D canvas, then
 * cut like a video edit: RGB split, zoom blur, glitch slices, flashes, film grain and letterbox.
 *
 *     0  the door flies to the centre (the DOM copy of the tile, moved by opening.ts)
 *   800  it turns to clay and Claude Code's spinner thinks under it: ✻ Thinking…
 *  2000  whip zoom into the door
 *  2400  science montage, one shot a beat: attention, DNA, circuits, a feature, scaling, "Keep thinking."
 *  4800  words slam on half beats over a warp: LEARN BUILD DISCOVER DREAM THE FUTURE IS, then BRIGHTER
 *  6800  BRIGHTER falls to dust, the dust spins into a vortex, slows right down…
 *  8000  …and snaps into Clawd on the drop. Clawd hops, waves, blinks, types hello, world
 *  9600  Clawd leaps at the camera; white at 10000, when the day opens; the light clears by 11000
 */

import { CLAWD_W, clawdDots, drawClawd, type Pose } from './clawd';
import {
  C,
  type Ctx,
  clamp,
  fit,
  glow,
  hit,
  inCubic,
  inExpo,
  inOutCubic,
  lerp,
  makeCanvas,
  MONO,
  outBack,
  outCubic,
  outExpo,
  refit,
  rng,
  SANS,
  SERIF,
  shimmer,
  span,
  spark,
  SPIN,
  spinner,
  TAU,
} from './kit';

export const SWAP = 800;
export const WHIP = 2000;
export const MONTAGE = 2400;
const SHOT = 400;
export const SLAMS = 4800;
const SLAM = 200;
export const BRIGHT = 6200;
export const DISSOLVE = 6800;
export const VORTEX = 7200;
export const SLOW = 7600;
export const SNAP = 7760;
export const DROP = 8000;
export const LEAP = 9600;
export const BOOM = 10000;
export const END = 11000;

const THINK_BEATS = [SWAP, 1200, 1600, WHIP];
const VERBS = ['Thinking…', 'Pondering…', 'Clauding…', 'Discovering…'];
const WORDS: { text: string; look: 'fill' | 'outline' | 'clay' | 'small' }[] = [
  { text: 'LEARN', look: 'fill' },
  { text: 'BUILD', look: 'outline' },
  { text: 'DISCOVER', look: 'clay' },
  { text: 'DREAM', look: 'outline' },
  { text: 'THE', look: 'small' },
  { text: 'FUTURE', look: 'fill' },
  { text: 'IS', look: 'small' },
];
const HOPS = [8400, 8800, 9200];
/** Clawd's pixels are cut GRAIN × GRAIN for the dust; each grain flies FLY ms into place. */
const GRAIN = 3;
const FLY = 170;
const CAPTIONS = ['Fig. 1 — Attention', 'Fig. 2 — DNA', 'Fig. 3 — Circuits', 'Fig. 4 — Features', 'Fig. 5 — Scaling', ''];

interface Hit {
  at: number;
  rgb: number;
  shake: number;
  flash?: number;
  tint?: string;
  glitch?: number;
}
const HITS: Hit[] = [
  { at: SWAP, rgb: 12, shake: 8, flash: 0.6, glitch: 1 },
  { at: 1200, rgb: 7, shake: 5, flash: 0.16, tint: C.clay },
  { at: 1600, rgb: 7, shake: 5, flash: 0.16, tint: C.clay },
  { at: WHIP, rgb: 6, shake: 4, flash: 0.12, tint: C.clay },
  { at: MONTAGE, rgb: 16, shake: 12, flash: 0.9 },
  { at: MONTAGE + SHOT, rgb: 12, shake: 7, flash: 0.45, glitch: 1 },
  { at: MONTAGE + SHOT * 2, rgb: 12, shake: 8, flash: 0.3 },
  { at: MONTAGE + SHOT * 3, rgb: 12, shake: 7, flash: 0.45 },
  { at: MONTAGE + SHOT * 4, rgb: 12, shake: 7, flash: 0.3 },
  { at: MONTAGE + SHOT * 5, rgb: 12, shake: 9, flash: 0.55, tint: C.manilla },
  ...WORDS.map((_, i) => ({ at: SLAMS + i * SLAM, rgb: 11, shake: 10 })),
  { at: BRIGHT, rgb: 20, shake: 16, flash: 0.55, tint: C.manilla },
  { at: DISSOLVE, rgb: 8, shake: 4, glitch: 0.7 },
  { at: SLOW, rgb: 6, shake: 0 },
  { at: DROP, rgb: 24, shake: 28, flash: 0.72 },
  ...HOPS.map((at) => ({ at, rgb: 8, shake: 6, flash: 0.1, tint: C.clay })),
];

export interface View {
  /** Viewport, in CSS px. */
  W: number;
  H: number;
  /** Canvas pixels per CSS px. */
  ratio: number;
  /** Width of the door once it sits at the centre, in CSS px. */
  cw: number;
}

/** A grain of BRIGHTER on its way to becoming a pixel of Clawd. */
interface Dust {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  delay: number;
  orbit: number;
  /** Where the grain sits in the spinning disc, as an angle. */
  phase: number;
  lag: number;
  seed: number;
  spin: number;
  size: number;
  /** Where the grain sat along BRIGHTER, 0 (left) to 1 (right): its colour. */
  q: number;
}

export function createEdit(main: HTMLCanvasElement, view: View) {
  const { W, H, ratio, cw } = view;
  const ch = cw / 1.6;
  const cx = W / 2;
  const cy = H / 2;
  const reach = Math.hypot(W, H) / 2;
  const land = W >= H;
  /** Scale for strokes and small type. */
  const s = clamp(Math.min(W, H) / 900, 0.45, 1.4);
  const PW = main.width;
  const PH = main.height;
  const out = main.getContext('2d')!;
  const frame = makeCanvas(PW, PH);
  const g = frame.getContext('2d')!;
  // Made on first use.
  let buffer: HTMLCanvasElement | null = null;
  let channels: { c: HTMLCanvasElement; x: Ctx; color: string }[] | null = null;
  let grain: CanvasPattern | null = null;
  let dust: Dust[] | null = null;
  const sprites = new Map<string, HTMLCanvasElement>();

  // Clawd's place on the drop.
  const heroW = Math.min(W * (land ? 0.56 : 0.84), H * 0.78, 760);
  const U = heroW / CLAWD_W;
  const feet = cy + 5.5 * U;

  // Camera shake of the current frame, added by every camera.
  let shx = 0;
  let shy = 0;
  const camera = (zoom: number, rot = 0, ox = 0, oy = 0, fx = cx, fy = cy) => {
    g.translate(fx + ox + shx, fy + oy + shy);
    g.rotate(rot);
    g.scale(zoom, zoom);
    g.translate(-fx, -fy);
  };
  const fill = (style: string | CanvasGradient) => {
    g.fillStyle = style;
    g.fillRect(-4, -4, W + 8, H + 8);
  };

  /* ------------------------------------------------------------------ the door thinking */

  const GLYPHS = '{}[]()<>=+*/#;:01λπΣΔ∂∫∞ψΩ≈√';
  const sucks = (() => {
    const r = rng(12);
    const tints = [C.ivory, C.clayLight, C.kraft, C.cloud, C.manilla];
    return Array.from({ length: 150 }, (_, i) => ({
      born: lerp(250, WHIP + 150, i / 150) + r() * 120,
      life: lerp(1150, 650, i / 150),
      a: r() * TAU,
      r0: lerp(0.6, 1.05, r()) * reach,
      turn: lerp(0.7, 1.7, r()),
      glyph: GLYPHS[Math.floor(r() * GLYPHS.length)],
      size: lerp(20, 42, r()) * Math.max(0.7, s),
      tint: tints[Math.floor(r() * tints.length)],
    }));
  })();

  /** A glyph painted once, then stamped. */
  const glyphSprite = (glyph: string, tint: string) => {
    const key = glyph + tint;
    let c = sprites.get(key);
    if (!c) {
      c = makeCanvas(64, 64);
      const x = c.getContext('2d')!;
      x.font = `500 44px ${MONO}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = tint;
      x.fillText(glyph, 32, 34);
      sprites.set(key, c);
    }
    return c;
  };

  const drawSucks = (t: number) => {
    for (const p of sucks) {
      const q = (t - p.born) / p.life;
      if (q < 0 || q >= 1) continue;
      const fall = q ** 2.1;
      const r = lerp(p.r0, cw * 0.16, fall);
      const a = p.a + p.turn * q ** 1.5;
      const size = p.size * (1.25 - 0.8 * fall);
      g.globalAlpha = Math.min(1, q * 5) * (1 - span(q, 0.8, 1)) * 0.9;
      g.drawImage(glyphSprite(p.glyph, p.tint), cx + Math.cos(a) * r - size / 2, cy + Math.sin(a) * r * 0.8 - size / 2, size, size);
    }
    g.globalAlpha = 1;
  };

  /** Dot paper; each beat sends a soft pulse of light across it. */
  let paper: HTMLCanvasElement | null = null;
  const dotGrid = (t: number, beats: readonly number[]) => {
    const gap = Math.max(18, 30 * s);
    const cols = Math.ceil(W / gap) + 1;
    const rows = Math.ceil(H / gap) + 1;
    const ox = (W - (cols - 1) * gap) / 2;
    const oy = (H - (rows - 1) * gap) / 2;
    const d0 = Math.max(1.2, 1.7 * s);
    if (!paper) {
      paper = makeCanvas(PW, PH);
      const p = paper.getContext('2d')!;
      p.scale(ratio, ratio);
      p.fillStyle = C.ivory;
      p.globalAlpha = 0.08;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) p.fillRect(ox + i * gap - d0 / 2, oy + j * gap - d0 / 2, d0, d0);
    }
    g.drawImage(paper, 0, 0, W, H);
    const speed = reach / 520;
    const band = reach * 0.16;
    g.fillStyle = C.ivory;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = ox + i * gap;
        const y = oy + j * gap;
        const d = Math.hypot(x - cx, y - cy);
        let a = 0;
        for (const b of beats) {
          if (t < b) continue;
          const k = (d - (t - b) * speed) / band;
          if (k > -3 && k < 3) a += 0.55 * Math.exp(-k * k) * Math.exp(-(t - b) / 650);
        }
        if (a < 0.02) continue;
        g.globalAlpha = Math.min(1, a);
        g.fillRect(x - d0 / 2, y - d0 / 2, d0, d0);
      }
    }
    g.globalAlpha = 1;
  };

  const drawDoor = (t: number, charge: number) => {
    const beat = THINK_BEATS.reduce((sum, b) => sum + hit(t, b, 120), 0);
    const tremble = charge ** 2 * 3.2 * s;
    const r = cw / 12;
    const sc = 1 + 0.05 * beat + 0.05 * charge;
    g.save();
    g.translate(cx + Math.sin(t / 23) * tremble, cy + Math.cos(t / 31) * tremble);
    g.rotate(Math.sin(t / 47) * 0.012 * charge);
    g.scale(sc, sc);
    glow(g, 0, 0, cw * (0.85 + 0.45 * charge), C.clay, 0.4 + 0.45 * charge);
    const body = g.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
    body.addColorStop(0, '#eb9a7c');
    body.addColorStop(0.5, C.clay);
    body.addColorStop(1, C.clayDeep);
    g.fillStyle = body;
    g.beginPath();
    g.roundRect(-cw / 2, -ch / 2, cw, ch, r);
    g.fill();
    const sheen = g.createLinearGradient(0, -ch / 2, 0, ch / 2);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    g.fillStyle = sheen;
    g.fill();
    g.fillStyle = C.ivory;
    g.font = `${cw * 0.3}px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('12', 0, cw * 0.02);
    spark(g, cw / 2 - r * 1.35, -ch / 2 + r * 1.35, r * 0.6, t / 500, C.ivory, 0.95);
    g.restore();
  };

  /** Claude Code's status line: the spinner, a verb that changes on every beat, and how to stop it. */
  const thinkingLine = (t: number, x: number, y: number, size: number, verbs: readonly string[], beats: readonly number[], hint = '(esc to interrupt)') => {
    let k = 0;
    while (k < beats.length - 1 && t >= beats[k + 1]) k++;
    const swap = outExpo(span(t - beats[k], 0, 170));
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `500 ${size}px ${MONO}`;
    const vw = Math.max(...verbs.map((v) => g.measureText(v).width));
    g.font = `400 ${size * 0.62}px ${MONO}`;
    const hw = hint ? g.measureText(hint).width + size * 0.8 : 0;
    const gap = size * 1.35;
    const x0 = x - (gap + vw + hw) / 2;
    spinner(g, SPIN[Math.floor(t / 110) % SPIN.length], x0 + size * 0.45, y, size * 0.5, C.clay);
    g.save();
    g.beginPath();
    g.rect(x0 + gap - 4, y - size * 0.75, vw + 8, size * 1.5);
    g.clip();
    g.font = `500 ${size}px ${MONO}`;
    if (k > 0 && swap < 1) {
      g.globalAlpha = 1 - swap;
      g.fillStyle = C.clay;
      g.fillText(verbs[k - 1], x0 + gap, y - size * 1.2 * swap);
      g.globalAlpha = 1;
    }
    shimmer(g, verbs[k], x0 + gap, y + size * 1.2 * (1 - swap), C.clay, '#ffd9c7', (t % 1300) / 1300);
    g.restore();
    if (hint) {
      g.font = `400 ${size * 0.62}px ${MONO}`;
      g.fillStyle = C.cloud;
      g.fillText(hint, x0 + gap + vw + size * 0.8, y + size * 0.04);
    }
  };

  const thinking = (t: number) => {
    const charge = span(t, SWAP, WHIP);
    const whip = span(t, WHIP, MONTAGE);
    fill(C.slate);
    const pulse = THINK_BEATS.reduce((sum, b) => sum + hit(t, b, 220), 0);
    glow(g, cx, cy, reach * (0.55 + 0.25 * charge), C.clay, 0.22 + 0.3 * charge + 0.18 * pulse);
    dotGrid(t, THINK_BEATS);
    const punch = 0.06 * THINK_BEATS.reduce((sum, b) => sum + hit(t, b, 140), 0);
    g.save();
    camera((1 + punch) * (1 + 15 * inExpo(whip)), Math.sin(t / 900) * 0.012 * (1 - whip));
    drawSucks(t);
    drawDoor(t, charge);
    const size = clamp(28 * s, 15, 32);
    thinkingLine(t, cx, cy + ch / 2 + size * 2.4, size, VERBS, THINK_BEATS);
    g.restore();
  };

  /* ------------------------------------------------------------------ the montage */

  /** Every shot opens on a punch-in and keeps drifting closer. */
  const punchIn = (lt: number, from = 1.14) => lerp(from, 1, outExpo(span(lt, 0, 260))) * (1 + 0.05 * (lt / SHOT));

  const attention = (lt: number) => {
    fill(C.slate);
    glow(g, cx, cy, reach * 0.75, C.clay, 0.14);
    g.save();
    camera(punchIn(lt, 1.32));
    const tokens = ['What', ' comes', ' next', '?'];
    const ids = ['3923', '4131', '1828', '30'];
    const fs = fit(g, tokens.join(''), (px) => `${px}px ${SERIF}`, W * 0.8, H * 0.15);
    g.font = `${fs}px ${SERIF}`;
    const space = g.measureText(' ').width;
    const widths = tokens.map((tk) => g.measureText(tk).width);
    let x = cx - widths.reduce((a, b) => a + b, 0) / 2;
    const y = cy + fs * 0.05;
    const pos = tokens.map((tk, i) => {
      const lead = tk.startsWith(' ') ? space : 0;
      const p = { x0: x + lead, x1: x + widths[i], mid: x + lead + (widths[i] - lead) / 2 };
      x += widths[i];
      return p;
    });
    const chips = [C.clay, C.sky, C.olive, C.fig];
    g.textBaseline = 'middle';
    pos.forEach((p, i) => {
      const k = outExpo(span(lt, i * 35, i * 35 + 170));
      if (k <= 0) return;
      g.globalAlpha = 0.3 * k;
      g.fillStyle = chips[i];
      g.beginPath();
      g.roundRect(p.x0 - fs * 0.09, y - fs * 0.6, p.x1 - p.x0 + fs * 0.18, fs * 1.12, fs * 0.14);
      g.fill();
      g.globalAlpha = k;
      g.fillStyle = C.ivory;
      g.textAlign = 'left';
      g.font = `${fs}px ${SERIF}`;
      g.fillText(tokens[i].trimStart(), p.x0, y + (1 - k) * fs * 0.3);
      g.font = `${Math.max(10, fs * 0.15)}px ${MONO}`;
      g.fillStyle = C.cloud;
      g.textAlign = 'center';
      g.fillText(ids[i], p.mid, y + fs * 0.78);
    });
    // Attention, from the last token back to the others.
    const from = pos[pos.length - 1];
    const weights = [0.15, 0.25, 0.5];
    g.lineCap = 'round';
    weights.forEach((wt, i) => {
      const k = outCubic(span(lt, 110 + i * 45, 290 + i * 45));
      if (k <= 0) return;
      const top = y - fs * 0.68;
      const x0 = from.mid;
      const x1 = pos[i].mid;
      const lift = Math.min(Math.abs(x0 - x1) * 0.3 + fs * 0.3, H * 0.26);
      g.beginPath();
      g.moveTo(x0, top);
      g.bezierCurveTo(x0, top - lift, x1, top - lift, x1, top);
      const len = Math.abs(x0 - x1) * 1.5 + lift * 2;
      g.setLineDash([len * k, len * 2]);
      g.globalAlpha = 0.28;
      g.strokeStyle = C.clay;
      g.lineWidth = (7 + 26 * wt) * s;
      g.stroke();
      g.globalAlpha = 1;
      g.strokeStyle = C.clayLight;
      g.lineWidth = (1.6 + 8 * wt) * s;
      g.stroke();
      g.setLineDash([]);
      if (k > 0.7) {
        g.globalAlpha = span(k, 0.7, 1);
        g.font = `${Math.max(10, 14 * s)}px ${MONO}`;
        g.fillStyle = C.manilla;
        g.textAlign = 'center';
        g.fillText(wt.toFixed(2), (x0 + x1) / 2, top - lift * 0.75 - 12 * s);
      }
    });
    // The attention pattern, as a matrix.
    const rows = [[1], [0.6, 0.4], [0.25, 0.35, 0.4], [0.15, 0.25, 0.5, 0.1]];
    const cell = clamp(fs * 0.26, 11, 32);
    const mx = cx - cell * 2;
    const my = y + fs * 1.05;
    rows.forEach((row, i) =>
      row.forEach((v, j) => {
        const k = outExpo(span(lt, 140 + (i + j) * 28, 300 + (i + j) * 28));
        if (k <= 0) return;
        g.globalAlpha = (0.14 + 0.86 * v) * k;
        g.fillStyle = C.clay;
        const inset = cell * 0.08 + (1 - k) * cell * 0.3;
        g.fillRect(mx + j * cell + inset, my + i * cell + inset, cell - inset * 2, cell - inset * 2);
      }),
    );
    g.globalAlpha = 1;
    g.restore();
  };

  const dna = (lt: number) => {
    fill(C.paper);
    glow(g, cx, cy, reach * 0.9, '#ffffff', 0.55, false);
    g.save();
    camera(punchIn(lt, 1.18), land ? -0.22 : Math.PI / 2 - 0.22);
    const along = (land ? W : H) * 1.5;
    const A = (land ? H : W) * 0.17;
    const k = TAU / (A * 3.4);
    const ph = lt * 0.011 + 0.6;
    const step = A * 0.26;
    const n = Math.ceil(along / step);
    const r = rng(5);
    const pairs = Array.from({ length: n + 1 }, () => (r() < 0.5 ? [C.sky, C.olive] : [C.clay, C.kraft]));
    const letters = Array.from({ length: n + 1 }, () => 'ATGC'[Math.floor(r() * 4)]);
    const beads: { x: number; y: number; z: number; strand: number }[] = [];
    g.lineCap = 'round';
    for (let i = 0; i <= n; i++) {
      const u = -along / 2 + i * step;
      const th = k * u + ph;
      const y1 = Math.sin(th) * A;
      const z = Math.cos(th);
      const x = cx + u;
      // The rung, one half per base.
      g.lineWidth = A * 0.075;
      g.globalAlpha = 0.55 + 0.3 * Math.abs(z);
      g.strokeStyle = pairs[i][0];
      g.beginPath();
      g.moveTo(x, cy + y1);
      g.lineTo(x, cy);
      g.stroke();
      g.strokeStyle = pairs[i][1];
      g.beginPath();
      g.moveTo(x, cy);
      g.lineTo(x, cy - y1);
      g.stroke();
      beads.push({ x, y: cy + y1, z, strand: 0 }, { x, y: cy - y1, z: -z, strand: 1 });
      if (i % 3 === 1 && z > 0.2) {
        g.globalAlpha = 0.7;
        g.fillStyle = C.slate;
        g.font = `${Math.max(10, A * 0.16)}px ${MONO}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(letters[i], x, cy + y1 + (y1 > 0 ? 1 : -1) * A * 0.26);
      }
    }
    // The two backbones, then the beads from the back to the front.
    for (const strand of [0, 1]) {
      g.globalAlpha = 0.45;
      g.strokeStyle = strand ? C.clay : C.slate;
      g.lineWidth = A * 0.05;
      g.beginPath();
      for (let x = -along / 2; x <= along / 2; x += step / 4) {
        const y = Math.sin(k * x + ph) * A * (strand ? -1 : 1);
        if (x === -along / 2) g.moveTo(cx + x, cy + y);
        else g.lineTo(cx + x, cy + y);
      }
      g.stroke();
    }
    beads.sort((a, b) => a.z - b.z);
    for (const b of beads) {
      g.globalAlpha = 0.45 + 0.55 * (b.z * 0.5 + 0.5);
      g.fillStyle = b.strand ? C.clay : C.slate;
      g.beginPath();
      g.arc(b.x, b.y, A * 0.1 * (0.72 + 0.34 * b.z), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
  };

  const circuits = (lt: number) => {
    fill('#191817');
    glow(g, cx, cy, reach * 0.8, C.sky, 0.1);
    g.save();
    // A whip pan in from the side.
    const pan = 1 - outCubic(span(lt, 0, 150));
    camera(punchIn(lt, 1.08), 0, pan * W * 0.45);
    const L = 5;
    const M = 4;
    const r = rng(33);
    const along = land ? W : H;
    const across = land ? H : W;
    const at = (i: number, j: number) => {
      const a = lerp(0.14, 0.86, i / (L - 1)) * along;
      const b = (lerp(0.27, 0.73, j / (M - 1)) + (r() - 0.5) * 0.05) * across;
      return land ? { x: a, y: b } : { x: b, y: a };
    };
    const nodes = Array.from({ length: L }, (_, i) => Array.from({ length: M }, (_, j) => at(i, j)));
    const path = [2, 1, 2, 1, 1];
    const labels = ['gift', 'winter', 'pixels', 'crab?', 'Clawd'];
    const curve = (p: { x: number; y: number }, q: { x: number; y: number }) => {
      const k = 0.5;
      return land
        ? ([p.x + (q.x - p.x) * k, p.y, q.x - (q.x - p.x) * k, q.y] as const)
        : ([p.x, p.y + (q.y - p.y) * k, q.x, q.y - (q.y - p.y) * k] as const);
    };
    g.lineWidth = Math.max(1, 1.4 * s);
    g.strokeStyle = '#4a4844';
    g.globalAlpha = 0.75;
    for (let i = 0; i < L - 1; i++) {
      for (let j = 0; j < M; j++) {
        for (const jj of [(j + 1) % M, (j + 2 + Math.floor(r() * 2)) % M]) {
          const p = nodes[i][j];
          const q = nodes[i + 1][jj];
          const [a, b, c, d] = curve(p, q);
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.bezierCurveTo(a, b, c, d, q.x, q.y);
          g.stroke();
        }
      }
    }
    g.globalAlpha = 1;
    // The thought travelling through the graph.
    const prog = span(lt, 30, 260) * (L - 1);
    for (let i = 0; i < L - 1; i++) {
      const k = clamp(prog - i);
      if (k <= 0) break;
      const p = nodes[i][path[i]];
      const q = nodes[i + 1][path[i + 1]];
      const [a, b, c, d] = curve(p, q);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.bezierCurveTo(a, b, c, d, q.x, q.y);
      const len = Math.hypot(q.x - p.x, q.y - p.y) * 1.25;
      g.setLineDash([len * k, len * 2]);
      g.lineCap = 'round';
      g.strokeStyle = C.clay;
      g.globalAlpha = 0.3;
      g.lineWidth = 12 * s;
      g.stroke();
      g.globalAlpha = 1;
      g.strokeStyle = '#ffd2bf';
      g.lineWidth = 3 * s;
      g.stroke();
      g.setLineDash([]);
      if (k < 1) {
        const u = k;
        const bx = (1 - u) ** 3 * p.x + 3 * (1 - u) ** 2 * u * a + 3 * (1 - u) * u * u * c + u ** 3 * q.x;
        const by = (1 - u) ** 3 * p.y + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * d + u ** 3 * q.y;
        glow(g, bx, by, 30 * s, '#ffe6da', 1);
      }
    }
    const nw = 38 * s;
    const nh = 24 * s;
    for (let i = 0; i < L; i++) {
      for (let j = 0; j < M; j++) {
        const p = nodes[i][j];
        const lit = path[i] === j ? clamp((prog - i + 0.15) * 4) : 0;
        if (lit > 0) glow(g, p.x, p.y, nw * 1.6, C.clay, lit * 0.9);
        g.fillStyle = lit > 0 ? C.clay : '#2e2d2a';
        g.beginPath();
        g.roundRect(p.x - (nw / 2) * (1 + 0.2 * lit), p.y - (nh / 2) * (1 + 0.2 * lit), nw * (1 + 0.2 * lit), nh * (1 + 0.2 * lit), 6 * s);
        g.fill();
        if (lit > 0) {
          g.globalAlpha = lit;
          g.font = `600 ${Math.max(11, 15 * s)}px ${MONO}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = C.ivory;
          g.fillText(labels[i], p.x, p.y - nh * 1.25);
          g.globalAlpha = 1;
        }
      }
    }
    g.restore();
  };

  const features = (lt: number) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f6ead2');
    sky.addColorStop(0.6, C.manilla);
    sky.addColorStop(0.61, '#a9bccb');
    sky.addColorStop(1, '#7f9db5');
    fill(sky);
    g.save();
    camera(punchIn(lt, 1.16), 0, -lt * 0.06 * s);
    const b = Math.min(W, H * 1.3);
    const deck = H * 0.6;
    const xa = cx - b * 0.25;
    const xb = cx + b * 0.25;
    const top = deck - b * 0.36;
    const tw = b * 0.024;
    g.fillStyle = C.bridge;
    g.strokeStyle = C.bridge;
    for (const x of [xa, xb]) {
      g.fillRect(x - tw / 2, top, tw, H - top);
      g.fillRect(x - tw * 0.85, top + b * 0.02, tw * 1.7, b * 0.012);
    }
    g.fillRect(-W, deck - b * 0.012, W * 3, b * 0.022);
    const sag = deck - b * 0.035;
    const cyc = 2 * sag - top;
    const cableAt = (x: number) => {
      const u = (x - xa) / (xb - xa);
      return (1 - u) ** 2 * top + 2 * (1 - u) * u * cyc + u * u * top;
    };
    g.lineWidth = Math.max(1, b * 0.0016);
    g.globalAlpha = 0.85;
    g.beginPath();
    for (let x = xa + b * 0.012; x < xb; x += b * 0.014) {
      g.moveTo(x, cableAt(x));
      g.lineTo(x, deck);
    }
    g.stroke();
    g.globalAlpha = 1;
    g.lineWidth = Math.max(2, b * 0.006);
    g.beginPath();
    g.moveTo(xa - b * 0.6, deck);
    g.quadraticCurveTo(xa - b * 0.14, top + b * 0.22, xa, top);
    g.quadraticCurveTo(cx, cyc, xb, top);
    g.quadraticCurveTo(xb + b * 0.14, top + b * 0.22, xb + b * 0.6, deck);
    g.stroke();
    // Fog rolling in under the deck and around the towers.
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 0.27 + lt * 0.00025) % 1.2) * W * 1.1 - W * 0.1;
      glow(g, fx, deck + b * (0.02 + 0.03 * (i % 2)), b * (0.16 + 0.05 * (i % 3)), '#ffffff', 0.75, false);
    }
    g.restore();
    // The feature, as an interpretability paper would show it: a label and how hard it fires.
    const k = outExpo(span(lt, 40, 260));
    const fs = Math.max(11, 17 * s);
    const lx = W * 0.07;
    const ly = Math.max(H * 0.17, 90 * s);
    g.globalAlpha = k;
    g.font = `600 ${fs}px ${MONO}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = C.slate;
    g.fillText('feature · Golden Gate Bridge', lx, ly);
    const cells = 14;
    const cwid = fs * 0.9;
    const on = Math.round(cells * outCubic(span(lt, 90, 330)));
    for (let i = 0; i < cells; i++) {
      g.fillStyle = i < on ? C.bridge : 'rgba(20, 20, 19, 0.15)';
      g.fillRect(lx + i * cwid * 1.25, ly + fs * 1.1, cwid, fs * 0.9);
    }
    g.fillStyle = C.slate;
    g.fillText(on === cells ? 'activation ×10' : 'activation', lx, ly + fs * 2.7);
    g.globalAlpha = 1;
  };

  const scaling = (lt: number) => {
    fill(C.slate);
    const climb = inCubic(span(lt, 190, 400));
    g.save();
    camera(punchIn(lt, 1.22), lerp(-0.12, 0, outExpo(span(lt, 0, 300))), 0, climb * H * 0.95);
    const x0 = W * 0.16;
    const x1 = W * 0.84;
    const y0 = H * 0.8;
    const y1 = H * 0.24;
    g.fillStyle = C.ivory;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) {
      g.globalAlpha = 0.16;
      g.fillRect(lerp(x0, x1, i / 8) - 1, lerp(y0, y1, j / 6) - 1, 2, 2);
    }
    g.globalAlpha = 0.5;
    g.strokeStyle = C.ivory;
    g.lineWidth = Math.max(1, 1.5 * s);
    g.beginPath();
    g.moveTo(x0, y1 - 20 * s);
    g.lineTo(x0, y0);
    g.lineTo(x1 + 20 * s, y0);
    g.stroke();
    g.globalAlpha = 0.75;
    g.font = `${Math.max(10, 14 * s)}px ${MONO}`;
    g.fillStyle = C.ivory;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.fillText('time →', x1 + 20 * s, y0 + 24 * s);
    g.textAlign = 'left';
    g.fillText('↑ what’s possible', x0 - 6 * s, y1 - 40 * s);
    g.globalAlpha = 1;
    const f = (u: number) => (Math.exp(3.3 * u) - 1) / (Math.exp(3.3) - 1);
    const P = (u: number) => [lerp(x0, x1, u), y0 - f(u) * (y0 - y1)] as const;
    const reach1 = outCubic(span(lt, 20, 250));
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [w, a, c] of [[14, 0.25, C.clay], [3.2, 1, '#ffd2bf']] as const) {
      g.lineWidth = w * s;
      g.globalAlpha = a;
      g.strokeStyle = c;
      g.beginPath();
      for (let u = 0; u <= reach1 + 1e-6; u += 0.02) {
        const [x, y] = P(Math.min(u, reach1));
        if (u === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      if (climb > 0) g.lineTo(x1 + climb * W * 0.04, y1 - climb * H * 1.15);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 1; i <= 10; i++) {
      const u = i / 10;
      if (u > reach1) break;
      const pop = outBack(span(lt, 20 + u * 230, 120 + u * 230));
      const [x, y] = P(u);
      g.fillStyle = C.ivory;
      g.beginPath();
      g.arc(x, y, 4.5 * s * pop, 0, TAU);
      g.fill();
    }
    const [tx, ty] = climb > 0 ? [x1 + climb * W * 0.04, y1 - climb * H * 1.15] : P(reach1);
    glow(g, tx, ty, 70 * s, C.clay, 1);
    spark(g, tx, ty, 16 * s, lt / 120, C.ivory, 1);
    g.restore();
  };

  const keepThinking = (lt: number) => {
    fill(C.clay);
    glow(g, cx, cy * 0.85, reach * 0.85, '#f3ab8d', 0.65, false);
    g.save();
    camera(1 + 0.05 * (lt / SHOT));
    // One line on a wide screen, two on a tall one.
    const lines = land ? ['Keep thinking.'] : ['Keep', 'thinking.'];
    const fs = fit(g, lines.reduce((a, b) => (a.length > b.length ? a : b)), (px) => `${px}px ${SERIF}`, W * 0.8, H * (land ? 0.19 : 0.14));
    g.font = `${fs}px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const lead = fs * 1.08;
    const first = cy + fs * 0.42 - ((lines.length - 1) * lead) / 2 + fs * 0.25 * (lines.length - 1);
    lines.forEach((line, i) => {
      const base = first + i * lead;
      const k = outExpo(span(lt, 20 + i * 60, 300 + i * 60));
      g.save();
      g.beginPath();
      g.rect(0, base - fs * 1.05, W, fs * 1.4);
      g.clip();
      g.fillStyle = C.slate;
      g.fillText(line, cx, base + (1 - k) * fs * 1.25);
      g.restore();
    });
    spark(g, cx, first - fs * 1.5, fs * 0.36, lt * 0.0025, C.slate, 1, outBack(span(lt, 70, 300)));
    g.restore();
  };

  const SHOTS = [attention, dna, circuits, features, scaling, keepThinking];

  /* ------------------------------------------------------------------ the future */

  const stars = (() => {
    const r = rng(77);
    const tints = [C.ivory, C.ivory, C.ivory, C.manilla, C.clayLight, C.kraft, C.sky];
    return Array.from({ length: 420 }, () => ({ a: r() * TAU, o: r(), sp: lerp(0.6, 1.4, r()), w: lerp(0.6, 1.9, r()), tint: tints[Math.floor(r() * tints.length)] }));
  })();
  /** How far the warp has travelled by t (in star depths). */
  const travel = (t: number) => {
    const ramp = BRIGHT - SLAMS;
    const u = Math.min(t, BRIGHT) - SLAMS;
    let z = 0.0004 * u + (0.0012 * u * u) / (2 * ramp);
    if (t > BRIGHT) z += 0.0016 * 260 * (1 - Math.exp(-(t - BRIGHT) / 260));
    for (let i = 0; i < WORDS.length; i++) {
      const at = SLAMS + i * SLAM;
      if (t > at) z += 0.09 * (1 - Math.exp(-(t - at) / 90));
    }
    return z;
  };
  const STAR_TINTS = [...new Set(stars.map((st) => st.tint))];
  const warp = (t: number, alpha = 1) => {
    fill('#0e0d0c');
    glow(g, cx, cy, reach * 0.65, C.clay, 0.28 * alpha);
    if (alpha <= 0.01) return;
    const z1 = travel(t);
    const z0 = travel(t - 30);
    const R = (z: number) => (reach * 0.04) / (1 - 0.975 * z);
    const LEVELS = 4;
    const batches = new Map<number, Path2D>();
    for (const st of stars) {
      const head = (st.o + z1 * st.sp) % 1;
      const tail = (st.o + z0 * st.sp) % 1;
      if (tail > head) continue;
      const r1 = R(head);
      const r0 = Math.max(R(tail), r1 - reach * 0.6);
      const ca = Math.cos(st.a);
      const sa = Math.sin(st.a);
      const key = STAR_TINTS.indexOf(st.tint) * LEVELS + Math.min(LEVELS - 1, Math.floor(head * LEVELS));
      let path = batches.get(key);
      if (!path) batches.set(key, (path = new Path2D()));
      path.moveTo(cx + ca * r0, cy + sa * r0);
      path.lineTo(cx + ca * r1 + 0.01, cy + sa * r1);
    }
    g.lineCap = 'round';
    for (const [key, path] of batches) {
      const head = ((key % LEVELS) + 0.6) / LEVELS;
      g.globalAlpha = Math.min(1, head ** 1.4 * 1.3) * alpha;
      g.strokeStyle = STAR_TINTS[Math.floor(key / LEVELS)];
      g.lineWidth = 1.25 * s * (0.6 + 2.2 * head);
      g.stroke(path);
    }
    g.globalAlpha = 1;
  };

  const slam = (i: number, lt: number) => {
    const word = WORDS[i];
    const big = word.look !== 'small';
    const fs = fit(g, word.text, (px) => `800 ${px}px ${SANS}`, W * (big ? 0.86 : 0.42), H * (big ? 0.34 : 0.2));
    const k = outExpo(span(lt, 0, 140));
    g.save();
    camera(lerp(1.45, 1, k) * (1 + 0.05 * (lt / SLAM)), (i % 2 ? 1 : -1) * 0.035 * (1 - k));
    g.font = `800 ${fs}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = cy + fs * 0.04;
    // Echoes of the word, larger and fainter, like a stutter.
    if (word.look === 'fill' || word.look === 'clay') {
      for (const [e, a] of [[1.22, 0.12], [1.48, 0.05]] as const) {
        g.save();
        g.translate(cx, y);
        g.scale(e, e);
        g.globalAlpha = a * (1 - k * 0.5);
        g.fillStyle = word.look === 'clay' ? C.clay : C.ivory;
        g.fillText(word.text, 0, 0);
        g.restore();
      }
    }
    if (word.look === 'outline') {
      g.globalAlpha = 0.1;
      g.fillStyle = C.ivory;
      g.fillText(word.text, cx, y);
      g.globalAlpha = 1;
      g.lineWidth = Math.max(1.5, fs * 0.022);
      g.strokeStyle = C.ivory;
      g.lineJoin = 'round';
      g.strokeText(word.text, cx, y);
    } else {
      g.globalAlpha = 1;
      g.fillStyle = word.look === 'clay' ? C.clay : word.look === 'small' ? C.manilla : C.ivory;
      g.fillText(word.text, cx, y);
    }
    g.restore();
  };

  const brighterSize = () => fit(g, 'BRIGHTER', (px) => `800 ${px}px ${SANS}`, W * 0.88, H * 0.3);

  const brighter = (t: number) => {
    const lt = t - BRIGHT;
    const fs = brighterSize();
    const k = outExpo(span(lt, 0, 180));
    const fade = 1 - span(t, DISSOLVE, DISSOLVE + 150);
    if (fade <= 0) return;
    g.save();
    camera(lerp(1.55, 1, k));
    g.globalAlpha = fade;
    glow(g, cx, cy, fs * 2.4, C.clay, 0.55 + 0.25 * Math.sin(lt / 90));
    g.font = `800 ${fs}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = g.measureText('BRIGHTER').width;
    const grad = g.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
    grad.addColorStop(0, C.manilla);
    grad.addColorStop(0.45, '#f3b79b');
    grad.addColorStop(1, C.clay);
    g.fillStyle = grad;
    g.fillText('BRIGHTER', cx, cy + fs * 0.04);
    // A light runs across the letters.
    const p = span(lt, 120, 560);
    if (p > 0 && p < 1) {
      const sh = g.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
      const at = lerp(-0.2, 1.2, p);
      sh.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sh.addColorStop(clamp(at - 0.12), 'rgba(255, 255, 255, 0)');
      sh.addColorStop(clamp(at), 'rgba(255, 255, 255, 0.95)');
      sh.addColorStop(clamp(at + 0.12), 'rgba(255, 255, 255, 0)');
      sh.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = sh;
      g.fillText('BRIGHTER', cx, cy + fs * 0.04);
    }
    g.restore();
  };

  /* ------------------------------------------------------------------ dust to Clawd */

  const hexRgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

  const makeDust = (): Dust[] => {
    const fs = brighterSize();
    g.font = `800 ${fs}px ${SANS}`;
    const tw = g.measureText('BRIGHTER').width;
    const left = cx - tw / 2;
    const r = rng(2026);
    // Where BRIGHTER's letters are: read back from a small drawing of the word.
    let points: [number, number][] = [];
    try {
      const k = Math.min(1, 480 / tw);
      const off = makeCanvas(tw * k + 8, fs * 1.4 * k);
      const o = off.getContext('2d', { willReadFrequently: true })!;
      o.font = `800 ${fs * k}px ${SANS}`;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.fillStyle = '#fff';
      o.fillText('BRIGHTER', off.width / 2, off.height / 2 + fs * 0.04 * k);
      const data = o.getImageData(0, 0, off.width, off.height).data;
      for (let y = 0; y < off.height; y += 2) {
        for (let x = 0; x < off.width; x += 2) {
          if (data[(y * off.width + x) * 4 + 3] > 150) points.push([cx + (x - off.width / 2) / k, cy + (y - off.height / 2) / k]);
        }
      }
    } catch {
      points = [];
    }
    if (points.length < 20) points = Array.from({ length: 400 }, () => [left + r() * tw, cy + (r() - 0.5) * fs * 0.7]);
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return clawdDots(GRAIN).map(([u, v], i) => {
      const [sx, sy] = points[i % points.length];
      const q = clamp((sx - left) / tw);
      return {
        sx,
        sy,
        ex: cx + (u - 9) * U,
        ey: feet + (v - 10) * U,
        delay: q * 170,
        orbit: lerp(0.05, 0.34, r() ** 0.8) * Math.min(W, H * 1.4),
        phase: r() * TAU,
        lag: r() * 50,
        seed: r() * 100,
        spin: lerp(-9, 9, r()),
        size: lerp(3, 6.5, r()) * Math.max(0.7, s),
        q,
      };
    });
  };

  /** How far the vortex has turned by t (radians): faster and faster, then the slow motion. */
  const turned = (t: number) => {
    if (t <= VORTEX) return 0;
    if (t <= SLOW) return 3.4 * span(t, VORTEX, SLOW) ** 2;
    return 3.4 + 0.55 * outCubic(span(t, SLOW, SNAP));
  };

  const dustAt = (d: Dust, t: number): [number, number] => {
    // Blown off the letters, left to right.
    const k1 = span(Math.min(t, VORTEX), DISSOLVE + d.delay, VORTEX + 60);
    const drift = outCubic(k1);
    const x1 = d.sx + (d.sx - cx) * 0.14 * drift + Math.sin(d.seed + t / 170) * 16 * s * k1;
    const y1 = d.sy + (d.sy - cy) * 0.3 * drift - 46 * s * drift + Math.cos(d.seed * 1.3 + t / 190) * 12 * s * k1;
    if (t <= VORTEX) return [x1, y1];
    // Caught in the vortex.
    const snapAt = SNAP + d.lag;
    const tv = Math.min(t, snapAt);
    const r0 = Math.hypot(x1 - cx, (y1 - cy) / 0.62);
    const a0 = Math.atan2((y1 - cy) / 0.62, x1 - cx);
    const rad = lerp(r0, d.orbit, inOutCubic(span(tv, VORTEX, SLOW))) * (1 + 0.05 * Math.sin(d.seed + tv / 60));
    const a = a0 + turned(tv) * (0.8 + 0.4 * ((d.seed * 7) % 1)) + d.phase * inOutCubic(span(tv, VORTEX, SLOW));
    const x2 = cx + Math.cos(a) * rad;
    const y2 = cy + Math.sin(a) * rad * 0.62;
    if (t <= snapAt) return [x2, y2];
    // Snapped into place: Clawd's outline in dust, just before the drop.
    const k3 = 1 - (1 - span(t, snapAt, snapAt + FLY)) ** 4;
    const bend = Math.sin(k3 * Math.PI) * 40 * s;
    const nx = -(d.ey - y2);
    const ny = d.ex - x2;
    const nl = Math.hypot(nx, ny) || 1;
    return [lerp(x2, d.ex, k3) + (nx / nl) * bend, lerp(y2, d.ey, k3) + (ny / nl) * bend];
  };

  const STOPS = [hexRgb(C.manilla), hexRgb('#f3b79b'), hexRgb(C.clay)];
  const SHADES = 5;
  const shades = new Map<number, string>();
  /** The grain's colour: its place in the word's gradient, turning to clay as it becomes Clawd. */
  const shade = (q: number, toClay: number) => {
    const key = Math.round(q * SHADES) * 16 + Math.round(toClay * SHADES);
    let col = shades.get(key);
    if (!col) {
      const qq = Math.round(q * SHADES) / SHADES;
      const m = Math.round(toClay * SHADES) / SHADES;
      const [a, b, k] = qq < 0.45 ? [STOPS[0], STOPS[1], qq / 0.45] : [STOPS[1], STOPS[2], (qq - 0.45) / 0.55];
      const rgb = [0, 1, 2].map((i) => Math.round(lerp(lerp(a[i], b[i], k), STOPS[2][i], m)));
      col = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
      shades.set(key, col);
    }
    return col;
  };

  const drawDust = (t: number) => {
    if (!dust) dust = makeDust();
    const trails = t > VORTEX && t < SNAP + 50 + FLY;
    const squares = new Map<string, Path2D>();
    const streaks = new Map<string, Path2D>();
    const add = (map: Map<string, Path2D>, col: string) => {
      let path = map.get(col);
      if (!path) map.set(col, (path = new Path2D()));
      return path;
    };
    for (const d of dust) {
      if (t < DISSOLVE + d.delay) continue;
      const [x, y] = dustAt(d, t);
      const k3 = span(t, SNAP + d.lag, SNAP + d.lag + FLY);
      const col = shade(d.q, Math.max(span(t, VORTEX, SNAP) * 0.5, k3));
      if (trails && k3 < 1) {
        const [px, py] = dustAt(d, t - 24);
        const path = add(streaks, col);
        path.moveTo(px, py);
        path.lineTo(x + 0.01, y);
      }
      const h = lerp(d.size, (U / GRAIN) * 1.08, k3 ** 1.5) / 2;
      const a = ((d.spin * (t - DISSOLVE)) / 1000) * (1 - k3);
      const c = Math.cos(a) * h;
      const sn = Math.sin(a) * h;
      const path = add(squares, col);
      path.moveTo(x - c + sn, y - sn - c);
      path.lineTo(x + c + sn, y + sn - c);
      path.lineTo(x + c - sn, y + sn + c);
      path.lineTo(x - c - sn, y - sn + c);
      path.closePath();
    }
    g.lineCap = 'round';
    g.lineWidth = 3.6 * Math.max(0.7, s);
    g.globalAlpha = 0.5;
    for (const [col, path] of streaks) {
      g.strokeStyle = col;
      g.stroke(path);
    }
    g.globalAlpha = 1;
    for (const [col, path] of squares) {
      g.fillStyle = col;
      g.fill(path);
    }
  };

  /** From the end of the slams to the drop: BRIGHTER, its dust, the vortex and the slow motion. */
  const toDust = (t: number) => {
    const still = span(t, DISSOLVE, VORTEX + 200);
    warp(t, 1 - still);
    const kv = span(t, VORTEX, SLOW);
    const ks = span(t, SLOW, DROP);
    if (t >= VORTEX) {
      // The room darkens for the slow motion.
      g.globalAlpha = 0.55 * ks;
      fill(C.ink);
      g.globalAlpha = 1;
      glow(g, cx, cy, reach * (0.3 + 0.45 * kv), C.clay, (0.2 + 0.35 * kv) * (1 - 0.65 * ks));
      const size = Math.min(W, H) * (0.05 + 0.12 * kv) * (1 - 0.45 * ks) * (1 - span(t, SNAP, DROP));
      spark(g, cx, cy, size, turned(t) * 0.8 + t / 900, C.clay, 0.95);
      glow(g, cx, cy, size * 1.6, '#ffe2d4', 0.5 * kv * (1 - ks));
    }
    if (t < DISSOLVE + 160) brighter(t);
    if (t >= DISSOLVE) drawDust(t);
    if (t >= VORTEX && t < SNAP) {
      const size = clamp(20 * s, 13, 26);
      g.globalAlpha = span(t, VORTEX, VORTEX + 120) * (1 - span(t, SNAP - 120, SNAP));
      thinkingLine(t, cx, H * 0.82 - size, size, ['Assembling…', 'Almost there…'], [VORTEX, SLOW], '');
      g.globalAlpha = 1;
    }
  };

  /* ------------------------------------------------------------------ Clawd */

  const heroPose = (t: number): Pose => {
    const lt = t - DROP;
    // Lands on the drop with a squash that rings out.
    const sq = 0.32 * Math.exp(-lt / 130) * Math.cos(lt / 46);
    let sx = 1 + sq * 0.7;
    let sy = 1 - sq;
    let lift = 0;
    let tuck = 0;
    for (const b of HOPS) {
      const k = (t - b) / 330;
      if (k >= 0 && k <= 1) {
        lift = Math.sin(k * Math.PI) * U * 2;
        tuck = Math.sin(k * Math.PI);
        sy *= 1 + 0.12 * Math.sin(k * Math.PI);
        sx *= 1 - 0.07 * Math.sin(k * Math.PI);
      }
      const land = hit(t, b + 330, 70);
      if (land > 0.01) {
        sy *= 1 - 0.16 * land;
        sx *= 1 + 0.12 * land;
      }
    }
    let arms: [number, number] = [0, 0];
    if (lt < 380) arms = [1, 1];
    else if (t < LEAP) arms = Math.floor((t - DROP) / 200) % 2 ? [1, 0] : [0, 1];
    let blink = 0;
    for (const b of [8660, 9380]) {
      const k = span(t, b, b + 130);
      if (k > 0 && k < 1) blink = 1 - Math.abs(2 * k - 1);
    }
    if (t >= LEAP) {
      const crouch = span(t, LEAP, LEAP + 110);
      const jump = span(t, LEAP + 110, BOOM);
      sy = (1 - 0.2 * crouch) * (1 + 0.3 * jump);
      sx = (1 + 0.14 * crouch) * (1 - 0.1 * jump);
      arms = jump > 0 ? [1, 1] : [0, 0];
      tuck = jump;
    }
    return {
      x: cx,
      y: feet - lift,
      unit: U,
      sx,
      sy,
      yaw: 0.38 * Math.sin(lt / 520) * (1 - span(t, LEAP, LEAP + 200)),
      arms,
      tuck,
      blink,
    };
  };

  const confetti = (() => {
    const r = rng(8);
    const tints = [C.clay, C.kraft, C.manilla, C.ivory, C.sky, C.olive, C.clayLight];
    return Array.from({ length: 160 }, () => {
      const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.7;
      const v = lerp(500, 1600, r()) * Math.max(0.6, s);
      return {
        x0: (r() - 0.5) * U * 12,
        y0: (r() - 0.5) * U * 7,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: lerp(5, 14, r()) * Math.max(0.6, s),
        spin: lerp(-8, 8, r()),
        flip: lerp(5, 14, r()),
        tint: tints[Math.floor(r() * tints.length)],
        life: lerp(1300, 2300, r()),
      };
    });
  })();

  /** Pixels thrown out, with drag and gravity, worked out for any time. */
  const drawConfetti = (age: number, ox: number, oy: number, list: typeof confetti, gravity = 1100) => {
    const k = 2.1;
    const gy = gravity * Math.max(0.6, s);
    for (const p of list) {
      if (age < 0 || age > p.life) continue;
      const tau = age / 1000;
      const e = 1 - Math.exp(-k * tau);
      const x = ox + p.x0 + (p.vx * e) / k;
      const y = oy + p.y0 + (gy * tau) / k + ((p.vy - gy / k) * e) / k;
      g.save();
      g.translate(x, y);
      g.rotate(p.spin * tau);
      g.scale(1, Math.max(0.12, Math.abs(Math.cos(p.flip * tau))));
      g.globalAlpha = 1 - span(age, p.life * 0.7, p.life);
      g.fillStyle = p.tint;
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      g.restore();
    }
    g.globalAlpha = 1;
  };

  const rays = (n: number, len: number, rot: number, alpha: number) => {
    if (alpha <= 0.01 || len <= 1) return;
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const wide = i % 2 ? 0.05 : 0.09;
      const l = len * (i % 3 ? 1 : 0.78);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, l);
      const tint = i % 2 ? '235, 170, 143' : '217, 119, 87';
      grad.addColorStop(0, `rgba(${tint}, ${0.42 * alpha})`);
      grad.addColorStop(1, `rgba(${tint}, 0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, l, a - wide, a + wide);
      g.closePath();
      g.fill();
    }
    g.restore();
  };

  const marquee = (t: number) => {
    const fs = Math.min(H * 0.2, W * 0.3);
    g.font = `800 ${fs}px ${SANS}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const unit = 'CLAWD  ';
    const tile = g.measureText(unit).width;
    const lt = t - DROP;
    const rows = [
      { y: cy - H * 0.31, dir: -1, look: 'fill', alpha: 0.07 },
      { y: cy, dir: 1, look: 'stroke', alpha: 0.16 },
      { y: cy + H * 0.31, dir: -1, look: 'clay', alpha: 0.2 },
    ];
    for (const row of rows) {
      const shift = (((lt * 0.11 * Math.max(0.6, s) * row.dir) % tile) + tile) % tile;
      g.globalAlpha = row.alpha * outCubic(span(lt, 0, 250));
      for (let x = -tile + shift; x < W + tile; x += tile) {
        if (row.look === 'stroke') {
          g.strokeStyle = C.ivory;
          g.lineWidth = Math.max(1, 1.6 * s);
          g.strokeText(unit, x, row.y);
        } else {
          g.fillStyle = row.look === 'clay' ? C.clay : C.ivory;
          g.fillText(unit, x, row.y);
        }
      }
    }
    g.globalAlpha = 1;
  };

  const hero = (t: number) => {
    const lt = t - DROP;
    const bg = g.createRadialGradient(cx, cy, 0, cx, cy, reach);
    bg.addColorStop(0, '#5b301f');
    bg.addColorStop(0.45, '#26160f');
    bg.addColorStop(1, C.ink);
    fill(bg);
    const leap = inExpo(span(t, LEAP + 110, BOOM));
    const pose = heroPose(t);
    const mid = pose.y - 5 * U;
    g.save();
    camera((1 + 0.22 * hit(t, DROP, 160)) * (1 + 0.04 * span(lt, 0, 1600)) * (1 + 12 * leap), Math.sin(lt / 700) * 0.02, 0, 0, cx, mid);
    const beat = HOPS.reduce((sum, b) => sum + hit(t, b, 160), 0) + hit(t, DROP, 200);
    rays(18, reach * 1.35 * outExpo(span(lt, 0, 380)), lt / 2600 + leap * 2, 0.75 + 0.25 * beat);
    marquee(t);
    glow(g, cx, mid, U * 13 * (1 + 0.08 * beat), C.clay, 0.55 + 0.3 * beat);
    // Shadow on the ground, smaller while Clawd is in the air.
    const air = clamp((feet - pose.y) / (U * 2));
    g.save();
    g.translate(cx, feet + U * 0.15);
    g.scale(1, 0.18);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, U * 8 * (1 - 0.35 * air));
    sh.addColorStop(0, `rgba(0, 0, 0, ${0.5 * (1 - 0.5 * air)})`);
    sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = sh;
    g.fillRect(-U * 9, -U * 9, U * 18, U * 18);
    g.restore();
    // Puffs of dust where Clawd lands.
    for (const at of [DROP, ...HOPS.map((b) => b + 330)]) {
      const k = span(t, at, at + 500);
      if (k <= 0 || k >= 1) continue;
      for (const side of [-1, 1]) glow(g, cx + side * U * (5 + 6 * outCubic(k)), feet - U * 0.3, U * (1.2 + 2.2 * k), C.manilla, 0.55 * (1 - k));
    }
    drawConfetti(lt, cx, mid, confetti);
    drawClawd(g, pose);
    g.restore();
    // hello, world, typed under Clawd.
    const msg = 'hello, world';
    const n = clamp(Math.floor((t - DROP - 520) / 45), 0, msg.length);
    if (t > DROP + 450 && leap < 0.3) {
      const size = clamp(26 * s, 15, 34);
      g.font = `500 ${size}px ${MONO}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const full = g.measureText(`> ${msg}`).width;
      const x0 = cx - full / 2;
      const y = Math.min(feet + H * 0.085, H - size * 3.2);
      g.globalAlpha = 1 - span(t, LEAP, LEAP + 150);
      g.fillStyle = C.clay;
      g.fillText('>', x0, y);
      const px = g.measureText('> ').width;
      g.fillStyle = C.ivory;
      g.fillText(msg.slice(0, n), x0 + px, y);
      if (Math.floor(t / 260) % 2 === 0 || n < msg.length) {
        g.fillStyle = C.clay;
        g.fillRect(x0 + px + g.measureText(msg.slice(0, n)).width + size * 0.12, y - size * 0.55, size * 0.55, size * 1.1);
      }
      g.globalAlpha = 1;
    }
  };

  /* ------------------------------------------------------------------ after the burst */

  const burst = (() => {
    const r = rng(99);
    const tints = [C.clay, C.kraft, C.manilla, C.clayLight, C.ivory];
    return Array.from({ length: 110 }, () => {
      const a = r() * TAU;
      return { a, v: lerp(0.3, 1.2, r()), size: lerp(10, 46, r()), tint: tints[Math.floor(r() * tints.length)], spin: lerp(-4, 4, r()), life: lerp(380, 760, r()) };
    });
  })();
  const fall = (() => {
    const r = rng(41);
    const tints = [C.clay, C.kraft, C.manilla, C.ivory, C.sky, C.clayLight];
    return Array.from({ length: 120 }, () => {
      const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.9;
      const v = lerp(300, 1300, r()) * Math.max(0.6, s);
      return {
        x0: (r() - 0.5) * W * 0.3,
        y0: (r() - 0.5) * H * 0.2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: lerp(5, 12, r()) * Math.max(0.6, s),
        spin: lerp(-8, 8, r()),
        flip: lerp(5, 14, r()),
        tint: tints[Math.floor(r() * tints.length)],
        life: lerp(700, 1000, r()),
      };
    });
  })();

  const after = (t: number) => {
    const age = t - BOOM;
    // Clawd's pixels rushing past the camera.
    for (const p of burst) {
      const k = age / p.life;
      if (k >= 1) continue;
      const r = reach * (0.05 + p.v * 1.3 * outCubic(k));
      const size = p.size * (1 + 2.5 * k) * Math.max(0.6, s);
      g.save();
      g.translate(cx + Math.cos(p.a) * r, cy + Math.sin(p.a) * r);
      g.rotate(p.spin * k);
      g.globalAlpha = 1 - k;
      g.fillStyle = p.tint;
      g.fillRect(-size / 2, -size / 2, size, size);
      g.restore();
    }
    g.globalAlpha = 1;
    drawConfetti(age, cx, cy, fall, 1500);
  };

  /* ------------------------------------------------------------------ the cut */

  const effects = (t: number) => {
    let rgb = 0;
    let shake = 0;
    let flash = 0;
    let tint: string = C.ivory;
    let glitch = 0;
    for (const h of HITS) {
      const dt = t - h.at;
      if (dt < 0 || dt > 900) continue;
      rgb += h.rgb * Math.exp(-dt / 85);
      shake += h.shake * Math.exp(-dt / 110);
      const f = (h.flash ?? 0) * Math.exp(-dt / 70);
      if (f > flash) {
        flash = f;
        tint = h.tint ?? C.ivory;
      }
      if (h.glitch && dt < 110) glitch = Math.max(glitch, h.glitch * (1 - dt / 110));
    }
    shake += 7 * span(t, VORTEX, SLOW) * (t < SLOW ? 1 : 0) + 5 * span(t, LEAP, BOOM);
    rgb += 7 * span(t, VORTEX, SLOW) * (t < SLOW ? 1 : 0) + 14 * inCubic(span(t, LEAP + 110, BOOM));
    const zoom = Math.max(t < MONTAGE ? 1.3 * inExpo(span(t, WHIP + 80, MONTAGE)) : 0, 0.55 * hit(t, MONTAGE, 90), 0.45 * hit(t, DROP, 120), 1.2 * inExpo(span(t, LEAP + 110, BOOM)));
    const whiteout = span(t, BOOM - 170, BOOM) ** 1.5;
    if (whiteout > flash) {
      flash = whiteout;
      tint = C.ivory;
    }
    const base = clamp(H * 0.075, 26, 74);
    let bars = base * outCubic(span(t, 250, SWAP));
    if (t >= VORTEX) bars = lerp(base, base * 1.9, inOutCubic(span(t, VORTEX, SNAP)));
    if (t >= DROP) bars = lerp(base * 1.9, base * 0.8, outExpo(span(t, DROP, DROP + 300))) * (1 - inCubic(span(t, LEAP, BOOM - 80)));
    if (t >= BOOM) bars = 0;
    return { rgb, shake, flash, tint, glitch, zoom, bars };
  };

  /** Blurs the frame towards or away from a point (zoom) by stacking scaled copies. */
  const zoomBlur = (amount: number, fx: number, fy: number) => {
    buffer ??= makeCanvas(PW, PH);
    const b = buffer.getContext('2d')!;
    b.globalCompositeOperation = 'copy';
    b.drawImage(frame, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const px = fx * ratio;
    const py = fy * ratio;
    for (let i = 1; i <= 6; i++) {
      const k = 1 + amount * 0.075 * i;
      g.globalAlpha = 0.5 / (i * 0.75 + 0.5);
      g.drawImage(buffer, px - px * k, py - py * k, PW * k, PH * k);
    }
    g.globalAlpha = 1;
  };

  /** Pulls the red and blue channels apart (done smaller: it only lasts a few frames). */
  const split = (d: number) => {
    if (!channels) {
      const k = Math.min(1, Math.sqrt(1.1e6 / (PW * PH)));
      channels = ['#ff0000', '#00ff00', '#0000ff'].map((color) => {
        const c = makeCanvas(PW * k, PH * k);
        return { c, x: c.getContext('2d')!, color };
      });
    }
    out.fillStyle = '#000';
    out.fillRect(0, 0, PW, PH);
    out.globalCompositeOperation = 'lighter';
    const dx = d * ratio;
    channels.forEach(({ c, x, color }, i) => {
      x.globalCompositeOperation = 'copy';
      x.drawImage(frame, 0, 0, c.width, c.height);
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = color;
      x.fillRect(0, 0, c.width, c.height);
      const o = (i - 1) * dx;
      out.drawImage(c, o, o * 0.3, PW, PH);
    });
    out.globalCompositeOperation = 'source-over';
  };

  /** Bands of the picture knocked sideways. */
  const slices = (t: number, amount: number) => {
    const r = rng(Math.floor(t / 40) * 7919 + 1);
    const n = 5 + Math.floor(amount * 9);
    for (let i = 0; i < n; i++) {
      const y = r() * PH;
      const h = (0.01 + r() * 0.07) * PH * amount;
      const dx = (r() - 0.5) * 0.22 * PW * amount;
      out.drawImage(frame, 0, y, PW, h, dx, y, PW, h);
      if (r() < 0.35) {
        out.globalCompositeOperation = 'lighter';
        out.fillStyle = r() < 0.5 ? 'rgba(217, 119, 87, 0.35)' : 'rgba(106, 155, 204, 0.3)';
        out.fillRect(0, y, PW, h);
        out.globalCompositeOperation = 'source-over';
      }
    }
  };

  const film = (t: number) => {
    if (!grain) {
      const n = makeCanvas(128, 128);
      const x = n.getContext('2d')!;
      const img = x.createImageData(128, 128);
      const r = rng(3);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (r() - 0.5) * 150;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      grain = out.createPattern(n, 'repeat');
    }
    if (!grain) return;
    const r = rng(Math.floor(t / 42) + 5);
    out.save();
    out.globalCompositeOperation = 'overlay';
    out.globalAlpha = 0.2;
    out.translate(-r() * 128, -r() * 128);
    out.fillStyle = grain;
    out.fillRect(0, 0, W + 128, H + 128);
    out.restore();
    const v = out.createRadialGradient(cx, cy, reach * 0.45, cx, cy, reach * 1.05);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    out.fillStyle = v;
    out.fillRect(0, 0, W, H);
  };

  const hud = (t: number, bars: number) => {
    out.fillStyle = '#0b0a09';
    out.fillRect(0, 0, W, bars);
    out.fillRect(0, H - bars, W, bars);
    if (bars < 22) return;
    const size = clamp(12 * s, 9, 13);
    out.font = `500 ${size}px ${MONO}`;
    out.textBaseline = 'middle';
    out.globalAlpha = 0.62 * span(bars, 22, 40);
    out.fillStyle = C.ivory;
    const pad = Math.max(14, W * 0.03);
    const frames = Math.floor((t % 1000) / 40);
    out.textAlign = 'left';
    out.fillText(`TC 00:00:${String(Math.floor(t / 1000)).padStart(2, '0')}:${String(frames).padStart(2, '0')}`, pad, bars / 2);
    out.textAlign = 'right';
    out.fillText('DAY 12 · ADVENT 2026', W - pad, bars / 2);
    const shot = Math.floor((t - MONTAGE) / SHOT);
    out.textAlign = 'left';
    if (t >= MONTAGE && t < SLAMS && CAPTIONS[shot]) out.fillText(CAPTIONS[shot], pad, H - bars / 2);
    out.textAlign = 'right';
    out.fillText('12 / 25', W - pad, H - bars / 2);
    out.globalAlpha = 1;
  };

  return {
    /** Draws the frame at t ms. */
    draw(t: number) {
      const fx = effects(t);
      shx = fx.shake * (Math.sin(t * 0.091) * 0.6 + Math.sin(t * 0.173) * 0.4);
      shy = fx.shake * (Math.cos(t * 0.083) * 0.6 + Math.sin(t * 0.211) * 0.4);
      const opaque = t >= SWAP && t < BOOM;

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, PW, PH);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (t < SWAP) drawSucks(t);
      else if (t < MONTAGE) thinking(t);
      else if (t < SLAMS) SHOTS[Math.min(SHOTS.length - 1, Math.floor((t - MONTAGE) / SHOT))]((t - MONTAGE) % SHOT);
      else if (t < BRIGHT) {
        warp(t);
        const i = Math.min(WORDS.length - 1, Math.floor((t - SLAMS) / SLAM));
        slam(i, t - SLAMS - i * SLAM);
      } else if (t < DISSOLVE) {
        warp(t);
        brighter(t);
      } else if (t < DROP) toDust(t);
      else if (t < BOOM) hero(t);
      else after(t);

      if (opaque && fx.zoom > 0.01) zoomBlur(fx.zoom, cx, t >= DROP ? feet - 5 * U : cy);

      out.setTransform(1, 0, 0, 1, 0, 0);
      out.globalAlpha = 1;
      out.globalCompositeOperation = 'source-over';
      out.clearRect(0, 0, PW, PH);
      if (opaque && fx.rgb > 0.8) split(fx.rgb);
      else out.drawImage(frame, 0, 0);
      if (opaque && fx.glitch > 0) slices(t, fx.glitch);
      out.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (opaque) film(t);
      if (fx.bars > 0.5) hud(t, fx.bars);
      // Flashes, then the white of the burst clearing over the opened day.
      const light = t >= BOOM ? 1 - outCubic(span(t, BOOM, BOOM + 850)) : fx.flash;
      if (light > 0.004) {
        out.globalAlpha = Math.min(1, light);
        out.fillStyle = t >= BOOM ? C.ivory : fx.tint;
        out.fillRect(0, 0, W, H);
        out.globalAlpha = 1;
      }
    },
    /** The webfonts have arrived: measure the type again. */
    refit() {
      refit();
      dust = null;
    },
    /** Gives the canvases' memory back at once (Safari counts it until they are collected). */
    dispose() {
      for (const c of [frame, buffer, paper, ...(channels ?? []).map((ch) => ch.c), ...sprites.values()]) {
        if (c) c.width = c.height = 0;
      }
      sprites.clear();
    },
  };
}
