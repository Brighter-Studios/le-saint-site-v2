/*
 * Day 13: an edit cut on the same beat as day 12 (150 bpm, a beat every 400 ms), in OpenAI's colours this time, that
 * closes on one small line: clawd-bar, the effort bar of Claude Code. Every frame is a pure function of the time,
 * drawn on a 2D canvas, then cut like a video edit: RGB split, zoom blur, glitch slices, flashes, film grain, letterbox.
 *
 *     0  the door flies to the centre (the DOM copy of the tile, moved by opening.ts); questions pour into it
 *   800  the green door glows on the beat…
 *  1200  …and stretches into ChatGPT's composer, where "what's behind door 13?" is typed
 *  1600  sent: the question becomes a bubble, ChatGPT starts thinking, effort light
 *  2000  whip zoom into the thinking dot
 *  2400  Codex's efforts, a shot a beat, in the colours Clawd wears for them: light, medium, high, extra high, max, ultra
 *  4800  words slam on half beats over a warp: ASK ANYTHING THINK HARDER NOW SEE THE…
 *  6200  …EFFORT, in the colours of Claude's efforts
 *  6800  EFFORT is squashed into one thin line, clawd-bar, and Clawd drops onto it
 *  7200  /effort low, medium, high, xhigh, max: a beat each with the bar's own animation; Clawd takes each colour
 *  9200  /effort ultracode: the surge runs along the line, its label comes in, Clawd crackles
 *  9600  clawd-bar, out now: /plugin install clawd-bar@suiveurtag-mods
 * 10400  Clawd jumps, the camera dives into the line and it opens: its light fills the screen at 10800, when the day
 *        opens; the light clears by 11800
 */

import {
  BAR,
  BAR_RAINBOW,
  CODEX,
  type Ctx,
  clamp,
  DISPLAY,
  drawPet,
  fit,
  glint,
  glow,
  hash,
  hit,
  inCubic,
  inExpo,
  INFO,
  inOutCubic,
  knot,
  lerp,
  makeCanvas,
  mix,
  MONO,
  O,
  outBack,
  outCubic,
  outExpo,
  PET,
  PET_H,
  PET_W,
  type PetLook,
  type PetPose,
  refit,
  rng,
  shimmer,
  smooth,
  span,
  TAU,
  UI,
} from './kit';

export const SWAP = 800;
export const MORPH = 1200;
export const SEND = 1600;
export const WHIP = 2000;
export const MONTAGE = 2400;
const SHOT = 400;
export const SLAMS = 4800;
const SLAM = 200;
export const EFFORT = 6200;
export const SQUASH = 6800;
export const LEVELS = 7200;
const STEP = 400;
export const ULTRA = LEVELS + 5 * STEP;
export const TITLE = ULTRA + 400;
export const PUSH = 10400;
export const BOOM = 10800;
export const END = 11800;

const QUESTION = 'what’s behind door 13?';
const TYPE_FROM = MORPH + 110;
const TYPE_TO = SEND - 70;
const PROMPTS = [
  'hi!',
  'why?',
  'explain it simply',
  'fix this bug',
  'a haiku about snow',
  'plan my trip',
  'draw a fox',
  'translate this',
  'summarize',
  'how do I…',
  'recipe ideas',
  'tl;dr',
  'write an email',
  'what’s 13²?',
  'review my code',
  'make it pop',
  'is it Christmas yet?',
  'help',
  'gift ideas',
  'name my cat',
  'refactor',
  'make a plan',
];

/** Codex's efforts, as Clawd wears them. */
const EFFORTS = [
  { word: 'light', color: CODEX.light, fig: 'Fig. 1 — Thinking' },
  { word: 'medium', color: CODEX.medium, fig: 'Fig. 2 — Voice' },
  { word: 'high', color: CODEX.high, fig: 'Fig. 3 — Voice mode' },
  { word: 'extra high', color: CODEX.xhigh, fig: 'Fig. 4 — Codex' },
  { word: 'max', color: CODEX.max, fig: 'Fig. 5 — Images' },
  { word: 'ultra', color: CODEX.ultra, fig: 'Fig. 6 — Deep space' },
] as const;

const WORDS: { text: string; look: 'fill' | 'outline' | 'green' | 'small' }[] = [
  { text: 'ASK', look: 'fill' },
  { text: 'ANYTHING', look: 'outline' },
  { text: 'THINK', look: 'green' },
  { text: 'HARDER', look: 'fill' },
  { text: 'NOW', look: 'small' },
  { text: 'SEE', look: 'outline' },
  { text: 'THE', look: 'small' },
];

/** Claude's efforts, a beat each on the bar; ultracode comes on top of max. */
const LEVEL_NAMES = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
type Level = (typeof LEVEL_NAMES)[number];
const LEVEL_COLOR: Record<Level, string> = { low: BAR.low, medium: BAR.medium, high: BAR.high, xhigh: BAR.xhigh, max: BAR_RAINBOW[2] };
const PET_LOOK: Record<Level | 'ultracode', PetLook> = {
  low: { mode: 0, color: PET.low },
  medium: { mode: 0, color: PET.medium },
  high: { mode: 0, color: PET.high },
  xhigh: { mode: 1, color: PET.xhigh },
  max: { mode: 2, color: PET.max },
  ultracode: { mode: 3, color: PET.ultracode },
};
const CLAY: PetLook = { mode: 0, color: '#D97757' };
/** When each command is entered: the levels, then ultracode. */
const ENTERS = [...LEVEL_NAMES.map((_, i) => LEVELS + i * STEP), ULTRA];
const COMMANDS = [...LEVEL_NAMES.map((l) => `/effort ${l}`), '/effort ultracode'];
const INSTALL = '/plugin install clawd-bar@suiveurtag-mods';
const DROP_AT = LEVELS - 170;
const LAND = LEVELS + 40;
const HOPS = [...ENTERS.slice(1), TITLE + 400];
const EFFORT_STOPS = [BAR.low, BAR.medium, BAR.high, BAR.xhigh, '#FF8A8A', '#FFE27A', '#8CC8FF', BAR.ultra];

interface Hit {
  at: number;
  rgb: number;
  shake: number;
  flash?: number;
  tint?: string;
  glitch?: number;
}
const HITS: Hit[] = [
  { at: SWAP, rgb: 12, shake: 8, flash: 0.55, tint: '#c9ffe9', glitch: 1 },
  { at: MORPH, rgb: 8, shake: 5, flash: 0.16, tint: O.green },
  { at: SEND, rgb: 9, shake: 6, flash: 0.2 },
  { at: WHIP, rgb: 6, shake: 4, flash: 0.08 },
  ...EFFORTS.map((e, i) => ({
    at: MONTAGE + i * SHOT,
    rgb: i ? 12 : 16,
    shake: i ? 8 : 12,
    flash: i ? 0.42 : 0.95,
    tint: e.color,
    glitch: i % 2 ? 1 : undefined,
  })),
  ...WORDS.map((_, i) => ({ at: SLAMS + i * SLAM, rgb: 11, shake: 10 })),
  { at: EFFORT, rgb: 20, shake: 16, flash: 0.5, tint: '#ffffff' },
  { at: SQUASH, rgb: 10, shake: 6, glitch: 0.7 },
  { at: SQUASH + 170, rgb: 16, shake: 12, flash: 0.4, tint: BAR.low },
  ...LEVEL_NAMES.map((l, i) => ({ at: LEVELS + i * STEP, rgb: 8, shake: 6, flash: 0.14, tint: LEVEL_COLOR[l] })),
  { at: ULTRA, rgb: 22, shake: 18, flash: 0.5, tint: BAR.ultra, glitch: 0.8 },
  { at: TITLE, rgb: 10, shake: 8, flash: 0.2, tint: '#ffffff' },
  { at: TITLE + 400, rgb: 6, shake: 5 },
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
  let picture: { sharp: HTMLCanvasElement; soft: HTMLCanvasElement } | null = null;
  const sprites = new Map<string, HTMLCanvasElement>();
  const bars0 = clamp(H * 0.075, 26, 74);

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
  /** OpenAI's soft fields of colour, drifting. */
  const fields = (t: number, tints: readonly string[], alpha: number) => {
    tints.forEach((tint, i) => {
      const a = t / 2100 + i * 2.4;
      glow(g, cx + Math.cos(a) * W * 0.24, cy + Math.sin(a * 1.27 + i) * H * 0.2, reach * (0.62 - 0.06 * i), tint, alpha);
    });
  };

  /* ------------------------------------------------------------------ the question */

  const pillW = Math.min(W * (land ? 0.6 : 0.9), 760);
  const pillH = clamp(60 * s, 44, 70);
  const fsUI = pillH * 0.33;
  const rowX = cx - pillW / 2;
  const askY = cy - H * (land ? 0.17 : 0.15);
  const thinkY = cy - H * 0.01;
  const dotR = pillH * 0.15;
  const dotX = rowX + dotR * 1.4;

  const chips = (() => {
    const r = rng(13);
    return Array.from({ length: 110 }, (_, i) => ({
      born: lerp(220, SEND - 260, i / 110) + r() * 90,
      life: lerp(1100, 640, i / 110),
      a: r() * TAU,
      r0: lerp(0.62, 1.08, r()) * reach,
      turn: lerp(0.6, 1.5, r()),
      text: PROMPTS[Math.floor(r() * PROMPTS.length)],
      size: lerp(0.8, 1.25, r()) * Math.max(0.75, s),
    }));
  })();

  /** A question as a pill of ChatGPT's interface, painted once, then stamped. */
  const chipSprite = (text: string) => {
    let c = sprites.get(text);
    if (!c) {
      const fs = 30;
      const font = `500 ${fs}px ${UI}`;
      const probe = makeCanvas(4, 4).getContext('2d')!;
      probe.font = font;
      const w = Math.ceil(probe.measureText(text).width) + fs * 1.6;
      c = makeCanvas(w + 4, fs * 1.9 + 4);
      const x = c.getContext('2d')!;
      x.fillStyle = 'rgba(48, 48, 48, 0.96)';
      x.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      x.lineWidth = 2;
      x.beginPath();
      x.roundRect(2, 2, w, fs * 1.9, fs * 0.95);
      x.fill();
      x.stroke();
      x.font = font;
      x.fillStyle = O.text;
      x.textBaseline = 'middle';
      x.fillText(text, 2 + fs * 0.8, 2 + fs * 0.98);
      sprites.set(text, c);
    }
    return c;
  };

  const drawChips = (t: number) => {
    for (const p of chips) {
      const q = (t - p.born) / p.life;
      if (q < 0 || q >= 1) continue;
      const fall = q ** 2.1;
      const r = lerp(p.r0, cw * 0.1, fall);
      const a = p.a + p.turn * q ** 1.5;
      const sprite = chipSprite(p.text);
      const h = 24 * p.size * (1.2 - 0.85 * fall);
      const w = (sprite.width / sprite.height) * h;
      g.globalAlpha = Math.min(1, q * 5) * (1 - span(q, 0.8, 1)) * 0.95;
      g.drawImage(sprite, cx + Math.cos(a) * r - w / 2, cy + Math.sin(a) * r * 0.8 - h / 2, w, h);
    }
    g.globalAlpha = 1;
  };

  const typedAt = (t: number) => (t < SEND ? QUESTION.slice(0, Math.floor(QUESTION.length * span(t, TYPE_FROM, TYPE_TO))) : '');

  /** The door, then ChatGPT's composer it stretches into. */
  const composer = (t: number) => {
    const k = span(t, MORPH, MORPH + 320);
    const grow = outBack(k);
    const settle = outExpo(k);
    const kc = smooth(clamp(k * 1.6));
    const charge = span(t, SWAP, MORPH);
    const beat = hit(t, SWAP, 120) + hit(t, MORPH, 120);
    const down = outExpo(span(t, SEND + 40, SEND + 420));
    const w = lerp(cw, pillW, grow);
    const h = lerp(ch, pillH, settle);
    const r = lerp(cw / 12, pillH / 2, settle);
    const tremble = (1 - k) * charge ** 2 * 3.2 * s;
    const sc = 1 + (0.05 * beat + 0.04 * charge) * (1 - k);
    g.save();
    g.translate(cx + Math.sin(t / 23) * tremble, lerp(cy, cy + H * (land ? 0.3 : 0.32), down) + Math.cos(t / 31) * tremble);
    g.rotate(Math.sin(t / 47) * 0.012 * charge * (1 - k));
    g.scale(sc, sc);
    glow(g, 0, 0, Math.max(w, h * 2) * (0.85 + 0.4 * charge), O.green, (0.4 + 0.45 * charge) * (1 - 0.8 * k));
    const body = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    body.addColorStop(0, mix('#2bd39a', O.field, kc));
    body.addColorStop(0.5, mix(O.green, O.field, kc));
    body.addColorStop(1, mix('#08745a', O.field, kc));
    g.fillStyle = body;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, r);
    g.fill();
    g.lineWidth = Math.max(1, 1.2 * s);
    g.strokeStyle = `rgba(255, 255, 255, ${0.1 + 0.5 * (1 - kc)})`;
    g.stroke();
    if (kc < 1) {
      const sheen = g.createLinearGradient(0, -h / 2, 0, h / 2);
      sheen.addColorStop(0, `rgba(255, 255, 255, ${0.3 * (1 - kc)})`);
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      g.fillStyle = sheen;
      g.fill();
    }
    // The door's face, gone as it stretches.
    const face = 1 - clamp(k * 3);
    if (face > 0) {
      g.globalAlpha = face;
      knot(g, w / 2 - r * 1.55, -h / 2 + r * 1.55, r * 0.72, t / 700, '#ffffff', 0.95);
      g.fillStyle = '#ffffff';
      g.font = `600 ${cw * 0.3}px ${DISPLAY}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('13', 0, cw * 0.02);
      g.globalAlpha = 1;
    }
    // The composer: +, the text, a microphone and the send button.
    const ui = span(k, 0.45, 1);
    if (ui > 0) {
      g.globalAlpha = ui;
      const left = -w / 2;
      const right = w / 2;
      const ic = pillH * 0.13;
      g.strokeStyle = O.soft;
      g.lineCap = 'round';
      g.lineWidth = Math.max(1.4, pillH * 0.035);
      g.beginPath();
      g.moveTo(left + pillH * 0.55 - ic, 0);
      g.lineTo(left + pillH * 0.55 + ic, 0);
      g.moveTo(left + pillH * 0.55, -ic);
      g.lineTo(left + pillH * 0.55, ic);
      g.stroke();
      const typed = typedAt(t);
      const tx = left + pillH * 1.02;
      g.font = `400 ${fsUI}px ${UI}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      if (!typed) {
        g.fillStyle = O.mute;
        g.fillText('Ask anything', tx, 0);
      } else {
        g.fillStyle = O.text;
        g.fillText(typed, tx, 0);
      }
      if (t >= TYPE_FROM - 120 && t < SEND && (Math.floor(t / 260) % 2 === 0 || (t > TYPE_FROM && t < TYPE_TO))) {
        g.fillStyle = O.text;
        g.fillRect(tx + g.measureText(typed).width + 2, -fsUI * 0.6, Math.max(1.5, fsUI * 0.08), fsUI * 1.2);
      }
      // Microphone.
      const mx = right - pillH * 1.28;
      g.strokeStyle = O.soft;
      g.lineWidth = Math.max(1.3, pillH * 0.03);
      g.beginPath();
      g.roundRect(mx - pillH * 0.06, -pillH * 0.16, pillH * 0.12, pillH * 0.22, pillH * 0.06);
      g.stroke();
      g.beginPath();
      g.arc(mx, -pillH * 0.03, pillH * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
      g.moveTo(mx, pillH * 0.09);
      g.lineTo(mx, pillH * 0.15);
      g.stroke();
      // Send: white once there is text, pressed on the beat.
      const sx = right - pillH * 0.52;
      const rb = pillH * 0.33 * (1 - 0.2 * hit(t, SEND, 80) * span(t, SEND - 1, SEND + 40));
      const ready = typed.length > 0;
      g.fillStyle = ready ? '#ffffff' : '#676767';
      g.beginPath();
      g.arc(sx, 0, rb, 0, TAU);
      g.fill();
      g.strokeStyle = ready ? '#000000' : O.field;
      g.lineWidth = Math.max(1.6, rb * 0.15);
      g.beginPath();
      g.moveTo(sx, rb * 0.48);
      g.lineTo(sx, -rb * 0.45);
      g.moveTo(sx - rb * 0.38, -rb * 0.08);
      g.lineTo(sx, -rb * 0.47);
      g.lineTo(sx + rb * 0.38, -rb * 0.08);
      g.stroke();
      const ring = span(t, SEND, SEND + 320);
      if (ring > 0 && ring < 1) {
        g.globalAlpha = 0.6 * (1 - ring);
        g.strokeStyle = '#ffffff';
        g.lineWidth = Math.max(1, 2 * s);
        g.beginPath();
        g.arc(sx, 0, rb * (1 + 1.8 * outCubic(ring)), 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.restore();
  };

  /** After sending: the question as a bubble, then ChatGPT thinking with a pulsing dot. */
  const conversation = (t: number) => {
    if (t < SEND) return;
    const k = outExpo(span(t, SEND, SEND + 320));
    g.font = `400 ${fsUI}px ${UI}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const tw = g.measureText(QUESTION).width;
    const padX = pillH * 0.42;
    const bw = tw + padX * 2;
    const bh = pillH * 0.82;
    const x = lerp(cx - pillW / 2 + pillH * 1.02, cx + pillW / 2 - bw + padX, k);
    const y = lerp(cy, askY, k) - Math.sin(k * Math.PI) * 30 * s;
    g.globalAlpha = k;
    g.fillStyle = O.field;
    g.beginPath();
    g.roundRect(x - padX, y - bh / 2, bw, bh, bh / 2);
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = O.text;
    g.fillText(QUESTION, x, y);

    const a = span(t, SEND + 140, SEND + 300);
    if (a <= 0) return;
    const r = dotR * outBack(a) * (1 + 0.2 * Math.sin(t / 85));
    glow(g, dotX, thinkY, r * 5, '#ffffff', 0.35 * a);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(dotX, thinkY, Math.max(0, r), 0, TAU);
    g.fill();
    g.globalAlpha = a;
    g.font = `500 ${fsUI * 1.05}px ${UI}`;
    const lx = dotX + dotR * 2.6;
    shimmer(g, 'Thinking', lx, thinkY, O.mute, '#ffffff', ((t - SEND) % 900) / 900);
    const after = lx + g.measureText('Thinking').width + fsUI * 0.9;
    g.font = `500 ${fsUI * 0.68}px ${MONO}`;
    const label = 'effort · light';
    const lw = g.measureText(label).width;
    const chipH = fsUI * 1.4;
    g.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    g.lineWidth = Math.max(1, 1.2 * s);
    g.beginPath();
    g.roundRect(after, thinkY - chipH / 2, lw + chipH * 1.3, chipH, chipH / 2);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(after + chipH * 0.5, thinkY, chipH * 0.13, 0, TAU);
    g.fill();
    g.fillStyle = O.soft;
    g.fillText(label, after + chipH * 0.85, thinkY + 0.5);
    g.globalAlpha = 1;
  };

  const intro = (t: number) => {
    const whip = span(t, WHIP, MONTAGE);
    fill(O.ink);
    const pulse = [SWAP, MORPH, SEND, WHIP].reduce((sum, b) => sum + hit(t, b, 240), 0);
    fields(t, [O.green, '#0e6f86', O.greenDeep], 0.17 + 0.1 * pulse);
    const e = inOutCubic(whip);
    const punch = 0.05 * [SWAP, MORPH, SEND].reduce((sum, b) => sum + hit(t, b, 140), 0);
    g.save();
    camera((1 + punch) * (1 + 170 * inExpo(whip)), 0, (cx - dotX) * e, (cy - thinkY) * e, dotX, thinkY);
    drawChips(t);
    composer(t);
    conversation(t);
    g.restore();
  };

  /* ------------------------------------------------------------------ Codex's efforts */

  /** Every shot opens on a punch-in and keeps drifting closer. */
  const punchIn = (lt: number, from = 1.14) => lerp(from, 1, outExpo(span(lt, 0, 260))) * (1 + 0.05 * (lt / SHOT));

  /** The effort's name as a slide title, bottom left, rising out of a mask, with its kicker above. */
  const slideTitle = (i: number, lt: number, weight: number, paint: (x: number, w: number) => string | CanvasGradient) => {
    const e = EFFORTS[i];
    const font = (px: number) => `${weight} ${px}px ${DISPLAY}`;
    const fs = fit(g, e.word, font, W * (land ? 0.6 : 0.86), H * (land ? 0.17 : 0.1));
    const x = W * 0.065;
    const base = H - bars0 - H * 0.075;
    const k = outExpo(span(lt, 30, 260));
    g.font = font(fs);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const w = g.measureText(e.word).width;
    g.save();
    g.beginPath();
    g.rect(0, base - fs * 1.05, W, fs * 1.32);
    g.clip();
    g.fillStyle = paint(x, w);
    g.fillText(e.word, x, base + (1 - k) * fs * 1.1);
    g.restore();
    const ks = clamp(13 * s, 10, 16);
    g.font = `500 ${ks}px ${MONO}`;
    g.globalAlpha = outCubic(span(lt, 60, 220)) * 0.85;
    // Lightened towards white, so it still reads on the shots painted in its own colour.
    g.fillStyle = e.color === CODEX.light ? O.soft : mix(e.color, '#ffffff', e.color === CODEX.ultra ? 0.6 : 0.3);
    g.fillText(`CODEX · REASONING EFFORT  ${String(i + 1).padStart(2, '0')}/06`, x + 2, base - fs * 0.86);
    g.globalAlpha = 1;
  };
  const plain = (color: string) => () => color;
  /** A light sweeping across a word in `base`. */
  const sweep = (base: string, light: string, p: number) => (x: number, w: number) => {
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    const at = lerp(-0.2, 1.2, p);
    gr.addColorStop(0, base);
    gr.addColorStop(clamp(at - 0.12), base);
    gr.addColorStop(clamp(at), light);
    gr.addColorStop(clamp(at + 0.12), base);
    gr.addColorStop(1, base);
    return gr;
  };

  const lightShot = (lt: number) => {
    fill('#000000');
    glow(g, cx, cy, reach * 0.6, '#ffffff', 0.07);
    const oy = cy - H * 0.06;
    g.save();
    camera(punchIn(lt, 1.3), 0, 0, 0, cx, oy);
    const R = Math.min(W * 0.3, H * 0.26);
    const k = outExpo(span(lt, 0, 300));
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    g.lineWidth = Math.max(1, 1.5 * s);
    g.beginPath();
    g.arc(cx, oy, R * 1.16, 0, TAU);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = Math.max(2, 3.5 * s);
    const a1 = -Math.PI / 2 + TAU * k;
    g.beginPath();
    g.arc(cx, oy, R, -Math.PI / 2, a1);
    g.stroke();
    glow(g, cx + Math.cos(a1) * R, oy + Math.sin(a1) * R, 46 * s, '#ffffff', 0.9 * (1 - span(lt, 300, 400)));
    g.globalAlpha = outCubic(span(lt, 60, 240));
    g.font = `500 ${R * 0.15}px ${UI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    shimmer(g, 'Thought for 1s  ›', cx, oy, O.soft, '#ffffff', span(lt, 40, 400));
    g.globalAlpha = 1;
    g.restore();
    slideTitle(0, lt, 250, plain('#ffffff'));
  };

  const mediumShot = (lt: number) => {
    fill('#03110c');
    const oy = cy - H * 0.06;
    glow(g, cx, oy, reach * 0.7, CODEX.medium, 0.13);
    g.save();
    camera(punchIn(lt, 1.18), 0, 0, 0, cx, oy);
    const n = land ? 48 : 28;
    const wide = Math.min(W * 0.8, 1200);
    const bw = (wide / n) * 0.46;
    const amp = Math.min(H * 0.21, W * 0.24);
    g.fillStyle = CODEX.medium;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5;
      const env = Math.exp(-(u * u) / 0.08);
      const wave = 0.3 + 0.7 * Math.abs(Math.sin(i * 0.7 + lt * 0.021) * Math.cos(i * 0.31 - lt * 0.013));
      const appear = outExpo(span(lt, Math.abs(u) * 260, Math.abs(u) * 260 + 170));
      const h = Math.max(bw, amp * 2 * env * wave * appear);
      g.globalAlpha = (0.3 + 0.7 * env) * Math.max(0.15, appear);
      g.beginPath();
      g.roundRect(cx + u * wide - bw / 2, oy - h / 2, bw, h, bw / 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
    slideTitle(1, lt, 400, plain(CODEX.medium));
  };

  const highShot = (lt: number) => {
    fill('#00030a');
    const oy = cy - H * 0.06;
    const R = Math.min(W, H) * 0.25 * outBack(span(lt, 0, 240)) * (1 + 0.035 * Math.sin(lt / 55));
    g.save();
    camera(punchIn(lt, 1.12), 0, 0, 0, cx, oy);
    glow(g, cx, oy, Math.max(2, R * 2.3), CODEX.high, 0.55);
    if (R > 2) {
      g.save();
      g.beginPath();
      g.arc(cx, oy, R, 0, TAU);
      g.clip();
      const base = g.createRadialGradient(cx - R * 0.35, oy - R * 0.45, R * 0.05, cx, oy, R * 1.05);
      base.addColorStop(0, '#e8f6ff');
      base.addColorStop(0.35, '#6cc4ff');
      base.addColorStop(0.75, CODEX.high);
      base.addColorStop(1, '#0047c2');
      g.fillStyle = base;
      g.fillRect(cx - R, oy - R, R * 2, R * 2);
      // Clouds drifting through it, light and deep.
      for (let i = 0; i < 6; i++) {
        const a = lt * 0.005 * (i % 2 ? 1 : -1.3) + i * 1.9;
        const deep = i % 3 === 2;
        glow(
          g,
          cx + Math.cos(a) * R * (0.2 + 0.09 * i),
          oy + Math.sin(a * 1.3) * R * (0.22 + 0.07 * i),
          R * (0.6 - 0.05 * i),
          deep ? '#0058d6' : '#ffffff',
          deep ? 0.6 : 0.5,
          false,
        );
      }
      g.restore();
      g.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      g.lineWidth = Math.max(1, 1.5 * s);
      g.beginPath();
      g.arc(cx, oy, R, Math.PI * 1.08, Math.PI * 1.62);
      g.stroke();
    }
    g.restore();
    slideTitle(2, lt, 600, plain(CODEX.high));
  };

  const DIFF: [string, string][] = [
    ['$', 'codex "open door 13"'],
    ['•', 'Reading src/doors/13.ts'],
    ['•', 'Thinking harder · effort extra high'],
    ['-', 'const door = calendar.lock(13);'],
    ['+', 'const door = calendar.open(13);'],
    ['-', 'effort: "medium",'],
    ['+', 'effort: "xhigh",'],
    [' ', 'await gift.reveal(door);'],
    ['-', '// TODO: ask nicely'],
    ['+', '// asked nicely'],
    ['✓', '13 tests passed'],
  ];
  const xhighShot = (lt: number) => {
    fill('#0a0a0a');
    glow(g, W * 0.2, H * 0.8, reach * 0.7, CODEX.xhigh, 0.14);
    const tw = Math.min(W * (land ? 0.66 : 0.9), 980);
    const th = Math.min(H * 0.5, tw * 0.66);
    const x0 = cx - tw / 2 + (land ? W * 0.08 : 0);
    const y0 = cy - th / 2 - H * 0.1;
    g.save();
    camera(punchIn(lt, 1.1), -0.035, (1 - outCubic(span(lt, 0, 160))) * W * 0.4, 0);
    g.fillStyle = '#121212';
    g.strokeStyle = '#2c2c2c';
    g.lineWidth = Math.max(1, 1.4 * s);
    g.beginPath();
    g.roundRect(x0, y0, tw, th, 14 * s);
    g.fill();
    g.stroke();
    const hb = th * 0.12;
    g.fillStyle = '#3a3a3a';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(x0 + hb * (0.6 + 0.42 * i), y0 + hb / 2, hb * 0.12, 0, TAU);
      g.fill();
    }
    const fs = th * 0.058;
    g.font = `600 ${fs}px ${MONO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = O.soft;
    g.fillText('>_ codex', x0 + tw / 2, y0 + hb / 2);
    g.textAlign = 'left';
    g.save();
    g.beginPath();
    g.rect(x0, y0 + hb, tw, th - hb * 2);
    g.clip();
    const lh = fs * 1.6;
    const fits_ = Math.floor((th - hb * 2) / lh) - 1;
    const shown = Math.min(DIFF.length, Math.floor(span(lt, 0, 320) * DIFF.length) + 1);
    const scroll = Math.max(0, shown - fits_) * lh;
    g.font = `500 ${fs}px ${MONO}`;
    for (let i = 0; i < shown; i++) {
      const [sign, text] = DIFF[i];
      const y = y0 + hb + lh * (i + 0.85) - scroll;
      if (sign === '-' || sign === '+') {
        g.fillStyle = sign === '-' ? 'rgba(255, 99, 99, 0.15)' : 'rgba(95, 216, 154, 0.13)';
        g.fillRect(x0, y - lh / 2, tw, lh);
      }
      g.fillStyle = sign === '-' ? CODEX.xhigh : sign === '+' || sign === '✓' ? '#5fd89a' : sign === '•' ? O.soft : O.text;
      g.fillText(`${sign}  ${text}`, x0 + fs * 1.2, y);
    }
    g.restore();
    g.font = `500 ${fs}px ${MONO}`;
    shimmer(g, '◦ Working (13s • esc to interrupt)', x0 + fs * 1.2, y0 + th - hb * 0.55, CODEX.xhigh, '#ffffff', (lt % 600) / 600);
    g.restore();
    slideTitle(3, lt, 800, plain(CODEX.xhigh));
  };

  /** The picture being generated on max: a gold gift with a green ribbon, under a night of gold bokeh. */
  const makePicture = () => {
    const S = 480;
    const sharp = makeCanvas(S, S);
    const p = sharp.getContext('2d')!;
    const bg = p.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#0f1a3d');
    bg.addColorStop(1, '#3a1c4e');
    p.fillStyle = bg;
    p.fillRect(0, 0, S, S);
    const r = rng(1313);
    for (let i = 0; i < 28; i++) {
      const x = r() * S;
      const y = r() * S * 0.75;
      const rr = 8 + r() * 30;
      const b = p.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, `rgba(255, 211, 77, ${0.25 + r() * 0.35})`);
      b.addColorStop(1, 'rgba(255, 211, 77, 0)');
      p.fillStyle = b;
      p.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const floor = p.createRadialGradient(S / 2, S * 0.86, 0, S / 2, S * 0.86, S * 0.5);
    floor.addColorStop(0, 'rgba(255, 220, 140, 0.35)');
    floor.addColorStop(1, 'rgba(255, 220, 140, 0)');
    p.fillStyle = floor;
    p.fillRect(0, S * 0.6, S, S * 0.4);
    const bx = S * 0.27;
    const bw = S * 0.46;
    const by = S * 0.47;
    const bh = S * 0.33;
    const gold = p.createLinearGradient(bx, by, bx + bw, by + bh);
    gold.addColorStop(0, '#ffe8a3');
    gold.addColorStop(0.5, '#e7b23c');
    gold.addColorStop(1, '#9c6a16');
    p.fillStyle = gold;
    p.fillRect(bx, by, bw, bh);
    const lid = p.createLinearGradient(0, by - S * 0.08, 0, by + S * 0.02);
    lid.addColorStop(0, '#fff1c2');
    lid.addColorStop(1, '#d9a032');
    p.fillStyle = lid;
    p.fillRect(bx - S * 0.03, by - S * 0.075, bw + S * 0.06, S * 0.09);
    const ribbon = p.createLinearGradient(S / 2 - S * 0.04, 0, S / 2 + S * 0.04, 0);
    ribbon.addColorStop(0, '#0b7a5f');
    ribbon.addColorStop(0.5, '#19c37d');
    ribbon.addColorStop(1, '#0b7a5f');
    p.fillStyle = ribbon;
    p.fillRect(S / 2 - S * 0.035, by - S * 0.075, S * 0.07, bh + S * 0.075);
    p.fillStyle = '#12a67f';
    for (const side of [-1, 1]) {
      p.save();
      p.translate(S / 2, by - S * 0.08);
      p.rotate(side * 0.55);
      p.beginPath();
      p.ellipse(side * S * 0.075, -S * 0.02, S * 0.085, S * 0.045, 0, 0, TAU);
      p.fill();
      p.restore();
    }
    p.fillStyle = '#0b7a5f';
    p.beginPath();
    p.arc(S / 2, by - S * 0.08, S * 0.03, 0, TAU);
    p.fill();
    p.fillStyle = '#fff7df';
    p.save();
    p.translate(bx + bw * 0.78, by + bh * 0.45);
    p.rotate(-0.12);
    p.fillRect(-S * 0.055, -S * 0.04, S * 0.11, S * 0.08);
    p.fillStyle = '#7a4f0e';
    p.font = `800 ${S * 0.05}px ${DISPLAY}`;
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.fillText('13', 0, S * 0.003);
    p.restore();
    const shine = p.createLinearGradient(bx, by, bx + bw * 0.6, by + bh);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    shine.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
    p.fillStyle = shine;
    p.fillRect(bx, by, bw, bh);
    // Soft: the same, scaled right down and back up, as the picture looks before it is done.
    const tiny = makeCanvas(S / 20, S / 20);
    tiny.getContext('2d')!.drawImage(sharp, 0, 0, tiny.width, tiny.height);
    const soft = makeCanvas(S, S);
    const q = soft.getContext('2d')!;
    q.imageSmoothingEnabled = true;
    q.imageSmoothingQuality = 'high';
    q.drawImage(tiny, 0, 0, S, S);
    tiny.width = tiny.height = 0;
    return { sharp, soft };
  };
  const golds = (() => {
    const r = rng(55);
    return {
      glints: Array.from({ length: 11 }, (_, i) => ({ x: (r() - 0.5) * 1.5, y: (r() - 0.5) * 1.3, at: 40 + i * 30 + r() * 30, size: lerp(10, 26, r()), light: r() < 0.5 })),
      dust: Array.from({ length: 60 }, () => ({ x: (r() - 0.5) * 1.5, o: r(), sp: lerp(0.6, 1.6, r()), size: lerp(1.2, 3.4, r()), tw: r() * TAU })),
    };
  })();
  const maxShot = (lt: number) => {
    fill('#0b0802');
    const oy = cy - H * 0.08;
    glow(g, cx, oy, reach * 0.75, CODEX.max, 0.16);
    picture ??= makePicture();
    const fw = Math.min(W * (land ? 0.32 : 0.62), H * 0.52);
    g.save();
    camera(punchIn(lt, 1.16), lerp(0.06, 0, outExpo(span(lt, 0, 300))), 0, 0, cx, oy);
    const x0 = cx - fw / 2;
    const y0 = oy - fw / 2;
    glow(g, cx, oy, fw * 0.95, CODEX.max, 0.35);
    g.save();
    g.beginPath();
    g.roundRect(x0, y0, fw, fw, 18 * s);
    g.clip();
    const reveal = outCubic(span(lt, 20, 330));
    const ry = y0 + fw * reveal;
    g.drawImage(picture.soft, x0, y0, fw, fw);
    g.save();
    g.beginPath();
    g.rect(x0, y0, fw, ry - y0);
    g.clip();
    g.drawImage(picture.sharp, x0, y0, fw, fw);
    g.restore();
    if (reveal < 1) {
      const band = g.createLinearGradient(0, ry - fw * 0.1, 0, ry + fw * 0.02);
      band.addColorStop(0, 'rgba(255, 242, 184, 0)');
      band.addColorStop(0.8, 'rgba(255, 242, 184, 0.55)');
      band.addColorStop(1, 'rgba(255, 242, 184, 0)');
      g.fillStyle = band;
      g.fillRect(x0, ry - fw * 0.1, fw, fw * 0.12);
    }
    g.restore();
    g.strokeStyle = 'rgba(255, 242, 184, 0.4)';
    g.lineWidth = Math.max(1, 1.5 * s);
    g.beginPath();
    g.roundRect(x0, y0, fw, fw, 18 * s);
    g.stroke();
    for (const d of golds.dust) {
      const q = (d.o + (lt / 1000) * d.sp) % 1;
      const x = cx + d.x * fw + Math.sin(d.tw + lt / 120) * 6 * s;
      const y = oy + fw * 0.75 - q * fw * 1.5;
      g.globalAlpha = Math.sin(q * Math.PI) * (0.5 + 0.5 * Math.sin(d.tw + lt / 40));
      g.fillStyle = d.size > 2.6 ? CODEX.maxLight : CODEX.max;
      g.fillRect(x, y, d.size * s, d.size * s);
    }
    g.globalAlpha = 1;
    for (const gl of golds.glints) {
      const k = span(lt, gl.at, gl.at + 200);
      if (k <= 0 || k >= 1) continue;
      const x = cx + gl.x * fw;
      const y = oy + gl.y * fw;
      glow(g, x, y, gl.size * 2.2 * s, CODEX.max, 0.6 * Math.sin(k * Math.PI));
      glint(g, x, y, gl.size * s * Math.sin(k * Math.PI), gl.light ? CODEX.maxLight : CODEX.max, 1, k * 1.2);
    }
    g.restore();
    slideTitle(4, lt, 900, sweep(CODEX.max, '#ffffff', span(lt, 110, 400)));
  };

  const spaceStars = (() => {
    const r = rng(606);
    return Array.from({ length: 240 }, () => ({
      x: r(),
      y: r(),
      near: r() < 0.3,
      tw: r() * TAU,
      tint: r() < 0.4 ? CODEX.stars[0] : r() < 0.7 ? CODEX.stars[1] : '#ffffff',
      size: lerp(0.8, 2.4, r()),
    }));
  })();
  const nebula = (t: number, alpha = 1) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, CODEX.skyLow);
    sky.addColorStop(1, CODEX.skyHigh);
    fill(sky);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + t * 0.0009;
      glow(g, cx + Math.cos(a) * W * 0.3, cy + Math.sin(a * 1.4) * H * 0.25, reach * (0.38 + 0.06 * (i % 3)), i % 2 ? CODEX.cloudA : CODEX.cloudB, 0.35 * alpha);
    }
  };
  const ultraShot = (lt: number) => {
    nebula(lt);
    g.save();
    camera(punchIn(lt, 1.2), 0.03 * (1 - outExpo(span(lt, 0, 300))));
    for (const st of spaceStars) {
      const x = ((((st.x - lt * (st.near ? 0.0003 : 0.00008)) % 1) + 1) % 1) * W;
      g.globalAlpha = (0.55 + 0.45 * Math.sin(st.tw + lt * 0.02)) * (st.near ? 1 : 0.55);
      g.fillStyle = st.tint;
      const size = st.size * s * (st.near ? 1.4 : 1);
      g.fillRect(x, st.y * H, size, size);
    }
    g.globalAlpha = 1;
    const k = span(lt, 40, 320);
    if (k > 0 && k < 1) {
      const hx = lerp(W * 0.08, W * 0.92, k);
      const hy = lerp(H * 0.12, H * 0.5, k);
      const tx = hx - W * 0.22;
      const ty = hy - H * 0.11;
      const tail = g.createLinearGradient(tx, ty, hx, hy);
      tail.addColorStop(0, 'rgba(191, 208, 255, 0)');
      tail.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
      g.strokeStyle = tail;
      g.lineCap = 'round';
      g.lineWidth = Math.max(1.5, 3 * s);
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(hx, hy);
      g.stroke();
      glow(g, hx, hy, 34 * s, '#ffffff', 0.9);
    }
    const oy = cy - H * 0.07;
    g.globalAlpha = outCubic(span(lt, 60, 220));
    g.font = `500 ${clamp(30 * s, 16, 40)}px ${UI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    shimmer(g, 'Thought for 13s  ›', cx, oy, '#d9d0ff', '#ffffff', span(lt, 60, 400));
    g.globalAlpha = 1;
    g.restore();
    slideTitle(5, lt, 900, (x, w) => {
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, CODEX.stars[0]);
      gr.addColorStop(0.5, '#ffffff');
      gr.addColorStop(1, CODEX.stars[1]);
      return gr;
    });
  };

  const SHOTS = [lightShot, mediumShot, highShot, xhighShot, maxShot, ultraShot];

  /* ------------------------------------------------------------------ the words */

  const stars = (() => {
    const r = rng(77);
    const tints = ['#ffffff', '#ffffff', '#ffffff', CODEX.stars[0], CODEX.stars[1], CODEX.medium, '#bfd0ff'];
    return Array.from({ length: 420 }, () => ({ a: r() * TAU, o: r(), sp: lerp(0.6, 1.4, r()), tint: tints[Math.floor(r() * tints.length)] }));
  })();
  const STAR_TINTS = [...new Set(stars.map((st) => st.tint))];
  /** How far the warp has travelled by t (in star depths). */
  const travel = (t: number) => {
    const ramp = EFFORT - SLAMS;
    const u = clamp(Math.min(t, EFFORT) - SLAMS, 0, ramp);
    let z = 0.0004 * u + (0.0012 * u * u) / (2 * ramp);
    if (t > EFFORT) z += 0.0016 * 260 * (1 - Math.exp(-(t - EFFORT) / 260));
    for (let i = 0; i < WORDS.length; i++) {
      const at = SLAMS + i * SLAM;
      if (t > at) z += 0.09 * (1 - Math.exp(-(t - at) / 90));
    }
    return z;
  };
  const warp = (t: number, alpha = 1) => {
    fill('#07061a');
    glow(g, cx, cy, reach * 0.7, CODEX.ultra, 0.3 * alpha);
    if (alpha <= 0.01) return;
    const z1 = travel(t);
    const z0 = travel(t - 30);
    const R = (z: number) => (reach * 0.04) / (1 - 0.975 * z);
    const LEVELS_ = 4;
    const batches = new Map<number, Path2D>();
    for (const st of stars) {
      const head = (st.o + z1 * st.sp) % 1;
      const tail = (st.o + z0 * st.sp) % 1;
      if (tail > head) continue;
      const r1 = R(head);
      const r0 = Math.max(R(tail), r1 - reach * 0.6);
      const ca = Math.cos(st.a);
      const sa = Math.sin(st.a);
      const key = STAR_TINTS.indexOf(st.tint) * LEVELS_ + Math.min(LEVELS_ - 1, Math.floor(head * LEVELS_));
      let path = batches.get(key);
      if (!path) batches.set(key, (path = new Path2D()));
      path.moveTo(cx + ca * r0, cy + sa * r0);
      path.lineTo(cx + ca * r1 + 0.01, cy + sa * r1);
    }
    g.lineCap = 'round';
    for (const [key, path] of batches) {
      const head = ((key % LEVELS_) + 0.6) / LEVELS_;
      g.globalAlpha = Math.min(1, head ** 1.4 * 1.3) * alpha;
      g.strokeStyle = STAR_TINTS[Math.floor(key / LEVELS_)];
      g.lineWidth = 1.25 * s * (0.6 + 2.2 * head);
      g.stroke(path);
    }
    g.globalAlpha = 1;
  };

  const slam = (i: number, lt: number) => {
    const word = WORDS[i];
    const big = word.look !== 'small';
    const font = (px: number) => `900 ${px}px ${DISPLAY}`;
    const fs = fit(g, word.text, font, W * (big ? 0.86 : 0.42), H * (big ? 0.34 : 0.2));
    const k = outExpo(span(lt, 0, 140));
    g.save();
    camera(lerp(1.45, 1, k) * (1 + 0.05 * (lt / SLAM)), (i % 2 ? 1 : -1) * 0.035 * (1 - k));
    g.font = font(fs);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = cy + fs * 0.04;
    const tint = word.look === 'green' ? O.greenLight : '#ffffff';
    if (word.look === 'fill' || word.look === 'green') {
      for (const [e, a] of [
        [1.22, 0.12],
        [1.48, 0.05],
      ] as const) {
        g.save();
        g.translate(cx, y);
        g.scale(e, e);
        g.globalAlpha = a * (1 - k * 0.5);
        g.fillStyle = tint;
        g.fillText(word.text, 0, 0);
        g.restore();
      }
    }
    if (word.look === 'outline') {
      g.globalAlpha = 0.1;
      g.fillStyle = '#ffffff';
      g.fillText(word.text, cx, y);
      g.globalAlpha = 1;
      g.lineWidth = Math.max(1.5, fs * 0.022);
      g.strokeStyle = '#ffffff';
      g.lineJoin = 'round';
      g.strokeText(word.text, cx, y);
    } else {
      g.globalAlpha = 1;
      g.fillStyle = word.look === 'small' ? O.soft : tint;
      g.fillText(word.text, cx, y);
    }
    g.restore();
  };

  /* ------------------------------------------------------------------ EFFORT, squashed into the bar */

  const fsW = clamp(30 * s, 17, 38);
  const barW = Math.min(W * (land ? 0.72 : 0.9), 1120);
  const bx0 = cx - barW / 2;
  const bx1 = cx + barW / 2;
  const by = cy + H * (land ? 0.05 : 0.06);
  const lineH = Math.max(2, 3 * s);
  const wordGap = fsW * 0.5;
  const petU = fsW * 0.2;
  const petX = bx0 + barW * (land ? 0.64 : 0.58);
  const feet = by - lineH / 2;
  const infoY = by + fsW * 1.3;
  const boxY = by + fsW * 2;
  const boxH = fsW * 1.55;
  const labelFs = fsW * 0.84;

  const effortFont = (px: number) => `900 ${px}px ${DISPLAY}`;
  const effortSize = () => fit(g, 'EFFORT', effortFont, W * 0.86, H * 0.3);
  const effortFill = (x0: number, w: number) => {
    const gr = g.createLinearGradient(x0, 0, x0 + w, 0);
    EFFORT_STOPS.forEach((c, i) => gr.addColorStop(i / (EFFORT_STOPS.length - 1), c));
    return gr;
  };
  /** The width EFFORT takes on screen, once squashed. */
  const effortSpan = () => {
    g.font = effortFont(effortSize());
    return g.measureText('EFFORT').width * 1.22;
  };

  const effortWord = (t: number) => {
    const lt = t - EFFORT;
    const fs = effortSize();
    const k = outExpo(span(lt, 0, 180));
    const sq = span(t, SQUASH, SQUASH + 170);
    if (sq >= 1) return;
    g.save();
    camera(lerp(1.55, 1, k));
    g.translate(cx, lerp(cy, by, inOutCubic(sq)));
    g.scale(lerp(1, 1.22, outCubic(sq)), lerp(1, 0.03, inCubic(sq)));
    glow(g, 0, 0, fs * 2.2, '#ffffff', (0.22 + 0.1 * Math.sin(lt / 90)) * (1 - sq));
    g.font = effortFont(fs);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = g.measureText('EFFORT').width;
    for (const [e, a] of [
      [1.2, 0.12],
      [1.45, 0.05],
    ] as const) {
      g.save();
      g.scale(e, e);
      g.globalAlpha = a * (1 - k * 0.6) * (1 - sq);
      g.fillStyle = '#ffffff';
      g.fillText('EFFORT', 0, fs * 0.04);
      g.restore();
    }
    g.fillStyle = effortFill(-tw / 2, tw);
    g.fillText('EFFORT', 0, fs * 0.04);
    const p = span(lt, 120, 540);
    if (p > 0 && p < 1) {
      g.fillStyle = sweep('rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.95)', p)(-tw / 2, tw);
      g.fillText('EFFORT', 0, fs * 0.04);
    }
    g.restore();
  };

  const levelIndex = (t: number) => clamp(Math.floor((t - LEVELS) / STEP), 0, LEVEL_NAMES.length - 1);
  const wordWidths = new Map<string, number>();
  const wordWidth = (level: string) => {
    let w = wordWidths.get(level);
    if (w === undefined) {
      g.font = `700 ${fsW}px ${MONO}`;
      w = g.measureText(level).width;
      wordWidths.set(level, w);
    }
    return w;
  };
  const labelWidth = () => {
    g.font = `500 ${labelFs}px ${MONO}`;
    return g.measureText('ultracode').width + labelFs * 1.3;
  };
  /** Where the line runs: after the level's word, up to the ultracode label once it is on. */
  const lineSpan = (t: number): [number, number] => {
    const i = levelIndex(t);
    const at = LEVELS + i * STEP;
    const prev = wordWidth(LEVEL_NAMES[Math.max(0, i - 1)]);
    const w = lerp(prev, wordWidth(LEVEL_NAMES[i]), outExpo(span(t, at, at + 180)));
    let ls = bx0 + w + wordGap;
    let le = bx1 - (labelWidth() + wordGap) * outExpo(span(t, ULTRA + 420, ULTRA + 720));
    if (t < LEVELS + 60) {
      // Still settling from EFFORT's squashed width.
      const k = outExpo(span(t, SQUASH + 150, LEVELS + 60));
      const half = effortSpan() / 2;
      ls = lerp(cx - half, ls, k);
      le = lerp(cx + half, le, k);
    }
    return [ls, le];
  };

  /** A gradient that flows along the line, as the bar's repeating gradients. */
  const flow = (x0: number, x1: number, colors: readonly string[], period: number, shift: number) => {
    const len = Math.max(1, x1 - x0);
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    const n = colors.length;
    const step = period / n;
    for (let j = Math.floor(-shift / step) - 1; ; j++) {
      const x = j * step + shift;
      gr.addColorStop(clamp(x / len), colors[((j % n) + n) % n]);
      if (x > len) break;
    }
    return gr;
  };

  const line = (x0: number, x1: number, y: number, style: string | CanvasGradient, halo: string, thick: number, alpha = 1) => {
    if (x1 - x0 < 1 || alpha <= 0.01) return;
    g.save();
    g.globalAlpha = alpha * 0.55;
    g.shadowColor = halo;
    g.shadowBlur = 16 * s * ratio;
    g.fillStyle = style;
    g.beginPath();
    g.roundRect(x0, y - thick / 2, x1 - x0, thick, thick / 2);
    g.fill();
    g.shadowBlur = 0;
    g.globalAlpha = alpha;
    g.fill();
    g.restore();
  };

  const diamond = (x: number, y: number, r: number, color: string, solid: boolean) => {
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    if (solid) {
      g.fillStyle = color;
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, 1.4 * s);
      g.stroke();
    }
  };
  /** ϟ, drawn rather than typed: few fonts have it. */
  const bolt = (x: number, y: number, size: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + size * 0.18, y - size * 0.5);
    g.lineTo(x - size * 0.22, y + size * 0.06);
    g.lineTo(x + size * 0.02, y + size * 0.06);
    g.lineTo(x - size * 0.14, y + size * 0.5);
    g.lineTo(x + size * 0.26, y - size * 0.08);
    g.lineTo(x + size * 0.02, y - size * 0.08);
    g.closePath();
    g.fill();
  };

  /** The level's word, each letter in the colour of its animation. */
  const letterColor = (level: Level, i: number, n: number, lt: number, t: number) => {
    if (level === 'max') return BAR_RAINBOW[(i + Math.floor(t / 90)) % BAR_RAINBOW.length];
    if (level === 'low' && lt < 320) return (i + Math.floor(t / 45)) % 2 === 0 ? BAR.bolt : BAR.low;
    if (level === 'medium' && lt < 360) {
      const front = outCubic(lt / 360) * (n / 2);
      if (Math.abs(Math.abs(i - (n - 1) / 2) - front) < 1) return BAR.calm;
    }
    if (level === 'high' && i === Math.floor(lt / 110) % n) return BAR.cursor;
    if (level === 'xhigh' && i === Math.floor(lt / 45) % (n + 4)) return BAR.glint;
    return LEVEL_COLOR[level];
  };
  const word = (level: Level, x: number, y: number, lt: number, t: number, shown = level.length) => {
    g.font = `700 ${fsW}px ${MONO}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    let at = x;
    for (let i = 0; i < Math.min(shown, level.length); i++) {
      g.fillStyle = letterColor(level, i, level.length, lt, t);
      g.fillText(level[i], at, y);
      at += g.measureText(level[i]).width;
    }
  };

  /** low: a zigzag strike runs along the line, its head flashing. */
  const strike = (lt: number, ls: number, le: number) => {
    const k = span(lt, 0, 300);
    if (k <= 0 || k >= 1) return;
    const hx = lerp(ls - 30 * s, le + 10 * s, outCubic(k));
    const seg = 8 * s;
    const f = Math.floor(lt / 40);
    g.save();
    g.beginPath();
    g.rect(ls - 2, by - 30 * s, le - ls + 4, 60 * s);
    g.clip();
    g.beginPath();
    let first = true;
    for (let x = hx - 170 * s; x <= hx; x += seg) {
      const j = Math.round((x - hx) / seg);
      const yy = by + (j % 2 ? -1 : 1) * 6 * s * (0.4 + 0.6 * hash(j, f));
      if (first) g.moveTo(x, yy);
      else g.lineTo(x, yy);
      first = false;
    }
    g.lineTo(hx + 8 * s, by);
    const trail = g.createLinearGradient(hx - 170 * s, 0, hx, 0);
    trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
    trail.addColorStop(1, '#ffffff');
    g.strokeStyle = trail;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.5, 2.2 * s);
    g.stroke();
    glow(g, hx, by, 60 * s, BAR.low, 0.7);
    glow(g, hx, by, 26 * s, '#ffffff', 1);
    g.restore();
  };

  /** medium: a calm ripple leaves the centre and spreads both ways; the centre stays marked. */
  const ripple = (lt: number, ls: number, le: number) => {
    const mid = (ls + le) / 2;
    const k = outCubic(span(lt, 0, 360));
    const half = ((le - ls) / 2) * k;
    if (k < 1) {
      g.globalAlpha = 0.75 * (1 - k);
      g.fillStyle = BAR.calm;
      g.beginPath();
      g.roundRect(mid - half, by - 2.5 * s, half * 2, 5 * s, 2.5 * s);
      g.fill();
      g.globalAlpha = 1;
      for (const side of [-1, 1]) glow(g, mid + side * half, by, 22 * s, BAR.calm, 0.8 * (1 - k));
    }
    diamond(mid, by, 5 * s * outBack(span(lt, 0, 160)), BAR.calm, true);
  };

  /** high: a ruler of ticks, and a cursor that glides from tick to tick. */
  const ruler = (lt: number, ls: number, le: number) => {
    const step = 46 * s;
    const n = Math.max(2, Math.floor((le - ls) / step));
    g.fillStyle = BAR.tick;
    for (let j = 0; j <= n; j++) {
      const a = span(lt, j * 10, j * 10 + 90);
      if (a <= 0) continue;
      g.globalAlpha = 0.55 * a;
      g.fillRect(ls + j * step - 0.75 * s, by - 5 * s * a, 1.5 * s, 10 * s * a);
    }
    g.globalAlpha = 1;
    const at = [0, 110, 220, 330];
    const ticks = [0, 2, 5, 8].map((v) => Math.min(v, n));
    let h = 0;
    while (h < at.length - 1 && lt >= at[h + 1]) h++;
    const from = ticks[Math.max(0, h - 1)];
    const local = lt - at[h];
    const glide = smooth(clamp(local / 70));
    const x = ls + lerp(from, ticks[h], h ? glide : 1) * step;
    if (h > 0 && glide < 1) {
      g.strokeStyle = BAR.tick;
      g.lineWidth = Math.max(1, 1.5 * s);
      g.setLineDash([3 * s, 3 * s]);
      g.beginPath();
      g.moveTo(ls + from * step, by);
      g.lineTo(x, by);
      g.stroke();
      g.setLineDash([]);
    }
    const landing = local >= 70 && local < 150;
    if (landing) glow(g, x, by, 26 * s, BAR.cursor, 0.9 * (1 - (local - 70) / 80));
    diamond(x, by, 6 * s, BAR.cursor, landing || glide < 1);
  };

  /** xhigh: a white glint runs along the shimmering line. */
  const xglint = (lt: number, ls: number, le: number) => {
    const k = span(lt, 60, 380);
    if (k <= 0 || k >= 1) return;
    const x = lerp(ls - 60 * s, le + 60 * s, inOutCubic(k));
    const gr = g.createLinearGradient(x - 40 * s, 0, x + 40 * s, 0);
    gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
    gr.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
    gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.save();
    g.beginPath();
    g.rect(ls, by - 10 * s, le - ls, 20 * s);
    g.clip();
    g.fillStyle = gr;
    g.fillRect(x - 40 * s, by - 2.5 * s, 80 * s, 5 * s);
    g.restore();
  };

  const sparks = (() => {
    const r = rng(9200);
    return Array.from({ length: 16 }, (_, i) => ({ u: (i + 0.5) / 16 + (r() - 0.5) * 0.04, dy: (r() - 0.5) * 12, at: 50 + ((i + 0.5) / 16) * 560 + r() * 40, white: r() < 0.35 }));
  })();

  /** ultracode: a comet runs the line and lights it behind itself, sparks fly, the label comes in; then it crackles. */
  const surge = (t: number, ls: number, le: number) => {
    const ut = t - ULTRA;
    if (ut < 0) return;
    const T = 700;
    const k = span(ut, 0, T);
    const head = lerp(ls - 110 * s, le + 8 * s, inOutCubic(k));
    line(ls, Math.min(head, le), by, BAR.hot, BAR.hot, lineH * 1.25, 1 - span(ut, T * 0.7, T * 0.7 + 900));
    g.save();
    g.beginPath();
    g.rect(ls - 4, by - 40 * s, le - ls + 8, 80 * s);
    g.clip();
    if (k < 1) {
      const cg = g.createLinearGradient(head - 110 * s, 0, head, 0);
      cg.addColorStop(0, 'rgba(125, 249, 255, 0)');
      cg.addColorStop(0.75, BAR.hot);
      cg.addColorStop(1, '#ffffff');
      g.fillStyle = cg;
      g.beginPath();
      g.roundRect(head - 110 * s, by - 3.5 * s, 110 * s, 7 * s, 3.5 * s);
      g.fill();
      glow(g, head, by, 70 * s, BAR.hot, 0.9);
      glow(g, head, by, 24 * s, '#ffffff', 1);
    }
    for (const sp of sparks) {
      const q = span(ut, sp.at, sp.at + 520);
      if (q <= 0 || q >= 1) continue;
      const r = 3 * s * Math.sin(q * Math.PI) ** 0.6;
      g.fillStyle = sp.white ? '#ffffff' : BAR.hot;
      g.beginPath();
      g.arc(lerp(ls, le, sp.u), by + sp.dy * s * (1 + q), r, 0, TAU);
      g.fill();
    }
    // The crackle left on the line: white bolts and cyan dashes, more of them as the end nears.
    if (ut > T * 0.6) {
      const f = Math.floor(t / 45);
      const amount = 0.1 + 0.35 * span(t, PUSH - 300, BOOM);
      const cell = 12 * s;
      for (let x = ls; x < le - cell; x += cell) {
        const h = hash(Math.round(x / cell), f);
        if (h > 1 - amount * 0.35) bolt(x + cell / 2, by, cell * 1.2, '#ffffff');
        else if (h > 1 - amount) {
          g.fillStyle = BAR.hot;
          g.fillRect(x, by - lineH * 0.9, cell * 0.85, lineH * 1.8);
        }
      }
    }
    g.restore();
    // The label at the right end: ϟ ultracode, a glint running through it.
    const la = outCubic(span(ut, 450, 750));
    if (la > 0) {
      const lx = bx1 + (1 - la) * 14 * s;
      g.font = `500 ${labelFs}px ${MONO}`;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      const w = g.measureText('ultracode').width;
      g.globalAlpha = la;
      const p = ((ut - 450) % 1600) / 1600;
      g.fillStyle = sweep(BAR.ultra, '#ffffff', p)(lx - w, w);
      g.fillText('ultracode', lx, by);
      bolt(lx - w - labelFs * 0.62, by, labelFs * 1.05, Math.floor(t / 70) % 7 < 2 ? '#ffffff' : BAR.ultra);
      g.globalAlpha = 1;
    }
  };

  /** Clawd on the line: he drops in, hops on every beat and takes the colour of each effort. */
  const petPose = (t: number): PetPose | null => {
    if (t < DROP_AT) return null;
    let y = feet;
    let sx = 1;
    let sy = 1;
    let tuck = 0;
    if (t < LAND) {
      const k = span(t, DROP_AT, LAND);
      y = feet - (1 - k * k) * (feet + PET_H * petU * 1.2);
      tuck = 0.6;
      sy = 1.1;
      sx = 0.94;
    } else {
      const lt = t - LAND;
      const sq = 0.3 * Math.exp(-lt / 120) * Math.cos(lt / 40);
      sx = 1 + sq * 0.7;
      sy = 1 - sq;
    }
    for (const b of HOPS) {
      const k = (t - b) / 260;
      if (k >= 0 && k <= 1) {
        y -= Math.sin(k * Math.PI) * petU * 3;
        tuck = Math.sin(k * Math.PI);
        sy *= 1 + 0.12 * Math.sin(k * Math.PI);
        sx *= 1 - 0.07 * Math.sin(k * Math.PI);
      }
      const landed = hit(t, b + 260, 70);
      if (landed > 0.01) {
        sy *= 1 - 0.16 * landed;
        sx *= 1 + 0.12 * landed;
      }
    }
    let arms: [number, number] = [0, 0];
    if (t < LAND + 300) arms = [1, 1];
    else if (t >= TITLE) arms = Math.floor(t / 200) % 2 ? [0, 1] : [0, 0];
    else if (t >= ULTRA) arms = Math.floor(t / 120) % 2 ? [1, 0] : [0, 1];
    let blink = 0;
    for (const b of [8260, 9060, 9960]) {
      const k = span(t, b, b + 130);
      if (k > 0 && k < 1) blink = 1 - Math.abs(2 * k - 1);
    }
    if (t >= PUSH) {
      const crouch = span(t, PUSH, PUSH + 110);
      const jump = span(t, PUSH + 110, BOOM);
      sy = (1 - 0.22 * crouch) * (1 + 0.3 * jump);
      sx = (1 + 0.14 * crouch) * (1 - 0.1 * jump);
      y = feet - inCubic(jump) * H * 0.9;
      arms = jump > 0 ? [1, 1] : [0, 0];
      tuck = jump;
    }
    return { x: petX, y, unit: petU, sx, sy, arms, tuck, blink };
  };
  const petLook = (t: number): PetLook => (t < LEVELS ? CLAY : t >= ULTRA ? PET_LOOK.ultracode : PET_LOOK[LEVEL_NAMES[levelIndex(t)]]);

  /** Forked lightning around Clawd on ultracode, flickering. */
  const lightning = (t: number) => {
    const ut = t - ULTRA;
    if (ut < 80) return;
    const f = Math.floor(t / 70);
    const size = PET_W * petU;
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.shadowColor = BAR.hot;
    g.shadowBlur = 14 * s * ratio;
    for (let b = 0; b < 3; b++) {
      if (hash(f, b + 3) < 0.4) continue;
      const side = b % 2 ? 1 : -1;
      const x0 = petX + side * size * (0.55 + 0.4 * hash(b, f));
      const y0 = feet - size * (0.9 + 0.5 * hash(f, b + 9));
      const x1 = x0 + (hash(f + 2, b) - 0.5) * size * 0.4;
      const pts: [number, number][] = [];
      for (let j = 0; j <= 6; j++) {
        const k = j / 6;
        pts.push([lerp(x0, x1, k) + (j && j < 6 ? (hash(j + b * 7, f) - 0.5) * size * 0.22 : 0), lerp(y0, feet - lineH, k)]);
      }
      g.strokeStyle = '#ffffff';
      g.lineWidth = Math.max(1.2, 1.8 * s);
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
      const [fx, fy] = pts[3];
      g.moveTo(fx, fy);
      g.lineTo(fx + side * size * 0.18, fy + size * 0.12);
      g.lineTo(fx + side * size * 0.24, fy + size * 0.24);
      g.stroke();
    }
    g.restore();
  };

  /** The indicators under the bar, as clawd-bar shows them. */
  const infoRow = (t: number) => {
    const start = LEVELS + 150;
    if (t < start) return;
    const lt = t - LEVELS;
    const parts: { icon: 'model' | 'branch' | 'limit' | 'context' | 'agents' | 'cost'; text: string; color: string }[] = [
      { icon: 'model', text: 'Claude', color: INFO.model },
      { icon: 'branch', text: 'main', color: O.soft },
      { icon: 'limit', text: `${Math.round(23 + lt / 260)}%`, color: INFO.limit },
      { icon: 'context', text: `${Math.round(42 + lt / 55)}k/200k`, color: INFO.context },
    ];
    if (t >= ULTRA + 200) parts.push({ icon: 'agents', text: String(Math.min(4, 1 + Math.floor((t - ULTRA - 200) / 180))), color: INFO.agents });
    parts.push({ icon: 'cost', text: `$${(1.37 + lt / 4200).toFixed(2)}`, color: INFO.cost });
    const fs = fsW * 0.46;
    g.font = `400 ${fs}px ${MONO}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    let x = bx0;
    parts.forEach((p, i) => {
      const a = span(t, start + i * 60, start + 200 + i * 60);
      if (a <= 0) return;
      g.globalAlpha = a;
      if (i > 0) {
        g.fillStyle = '#5c5c58';
        g.fillText('·', x, infoY);
        x += fs * 1.2;
      }
      const ic = fs * 0.42;
      const ix = x + ic;
      if (p.icon === 'model') diamond(ix, infoY, ic, p.color, true);
      else if (p.icon === 'agents') bolt(ix, infoY, ic * 2.2, p.color);
      else if (p.icon !== 'cost') {
        g.strokeStyle = p.color;
        g.lineWidth = Math.max(1, fs * 0.09);
        g.beginPath();
        if (p.icon === 'branch') {
          g.moveTo(ix - ic * 0.6, infoY - ic);
          g.lineTo(ix - ic * 0.6, infoY + ic);
          g.moveTo(ix - ic * 0.6, infoY + ic * 0.2);
          g.quadraticCurveTo(ix + ic * 0.6, infoY + ic * 0.1, ix + ic * 0.6, infoY - ic);
        } else if (p.icon === 'limit') {
          g.arc(ix, infoY, ic, 0, TAU);
          g.moveTo(ix, infoY);
          g.lineTo(ix, infoY - ic * 0.7);
          g.moveTo(ix, infoY);
          g.lineTo(ix + ic * 0.5, infoY);
        } else {
          g.arc(ix, infoY, ic, 0, TAU);
          g.moveTo(ix + ic * 0.45, infoY);
          g.arc(ix, infoY, ic * 0.45, 0, TAU);
        }
        g.stroke();
      }
      if (p.icon !== 'cost') x += ic * 2 + fs * 0.45;
      g.fillStyle = p.color;
      g.fillText(p.text, x, infoY);
      x += g.measureText(p.text).width + fs * 0.6;
    });
    g.globalAlpha = 1;
  };

  /** What the prompt shows: each command typed just before its beat and entered on it, then the install line. */
  const promptAt = (t: number): { text: string; entered: number } => {
    if (t >= TITLE + 40) return { text: INSTALL.slice(0, Math.floor(INSTALL.length * span(t, TITLE + 40, TITLE + 520))), entered: ULTRA };
    for (let i = ENTERS.length - 1; i >= 0; i--) {
      const at = ENTERS[i];
      if (t < at - 250) continue;
      if (t < at) return { text: COMMANDS[i].slice(0, Math.floor(COMMANDS[i].length * span(t, at - 250, at - 60))), entered: i ? ENTERS[i - 1] : -1e9 };
      return { text: '', entered: at };
    }
    return { text: '', entered: -1e9 };
  };
  const promptBox = (t: number) => {
    const a = span(t, SQUASH + 150, LEVELS - 120);
    if (a <= 0) return;
    const { text, entered } = promptAt(t);
    const flash = hit(t, entered, 140);
    const color = t >= ULTRA ? BAR.ultra : LEVEL_COLOR[LEVEL_NAMES[levelIndex(t)]];
    g.globalAlpha = a;
    g.strokeStyle = mix('#4a4a46', color, flash * 0.9);
    g.lineWidth = Math.max(1, 1.3 * s);
    g.beginPath();
    g.roundRect(bx0, boxY, barW, boxH, boxH * 0.28);
    g.stroke();
    const fs = fsW * 0.52;
    g.font = `400 ${fs}px ${MONO}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const ty = boxY + boxH / 2;
    const tx = bx0 + boxH * 0.45;
    g.fillStyle = O.soft;
    g.fillText('>', tx, ty);
    const x = tx + g.measureText('> ').width;
    g.fillStyle = O.text;
    g.fillText(text, x, ty);
    if (Math.floor(t / 260) % 2 === 0 || text) {
      g.fillStyle = '#d0d0d0';
      g.fillRect(x + g.measureText(text).width + 1, ty - fs * 0.62, fs * 0.58, fs * 1.24);
    }
    g.globalAlpha = 1;
  };

  /** The title card: clawd-bar, out now. */
  const title = (t: number) => {
    const lt = t - TITLE;
    if (lt < 0) return;
    const font = (px: number) => `800 ${px}px ${DISPLAY}`;
    const fs = fit(g, 'clawd-bar', font, barW * (land ? 0.56 : 0.9), H * (land ? 0.16 : 0.1));
    // Upright, the title runs over Clawd: lift it clear of his lightning.
    const base = land ? feet - PET_H * petU - fsW * 0.75 : feet - PET_W * petU * 1.45 - fsW * 0.6;
    g.font = font(fs);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const text = 'clawd-bar';
    let x = bx0 - fs * 0.04;
    for (let i = 0; i < text.length; i++) {
      const k = outBack(span(lt, i * 26, i * 26 + 280));
      const w = g.measureText(text[i]).width;
      g.globalAlpha = span(lt, i * 26, i * 26 + 90);
      g.fillStyle = '#ffffff';
      g.fillText(text[i], x, base + (1 - k) * fs * 0.45);
      x += w;
    }
    const total = x - bx0;
    const p = span(lt, 320, 820);
    if (p > 0 && p < 1) {
      g.globalAlpha = 1;
      g.fillStyle = sweep('rgba(155, 246, 255, 0)', 'rgba(155, 246, 255, 0.95)', p)(bx0, total);
      g.fillText(text, bx0 - fs * 0.04, base);
    }
    // The kicker above, and the line under the prompt.
    const ks = clamp(13 * s, 10, 16);
    g.font = `600 ${ks}px ${MONO}`;
    g.globalAlpha = outCubic(span(lt, 120, 320));
    g.fillStyle = BAR.ultra;
    g.beginPath();
    g.arc(bx0 + ks * 0.35, base - fs * 0.86, ks * 0.3, 0, TAU);
    g.fill();
    g.fillText('NEW MOD FOR CLAUDE CODE · OUT NOW', bx0 + ks, base - fs * 0.86);
    g.globalAlpha = outCubic(span(lt, 200, 420));
    g.font = `400 ${clamp(16 * s, 11, 19)}px ${UI}`;
    g.fillStyle = O.soft;
    g.textBaseline = 'middle';
    g.fillText('Effort, in colour. Every level has its own animation.', bx0, boxY + boxH + fsW * 0.85);
    g.globalAlpha = 1;
  };

  /** From the squash to the burst: the line, its effort, Clawd, the indicators, the prompt and the title. */
  const barScene = (t: number) => {
    const still = span(t, SQUASH, SQUASH + 360);
    if (still < 1) warp(t, 1 - still);
    g.globalAlpha = still;
    fill('#0d0d0c');
    g.globalAlpha = 1;
    const i = levelIndex(t);
    const level = LEVEL_NAMES[i];
    const lt = t - (LEVELS + i * STEP);
    const color = t >= ULTRA ? BAR.ultra : LEVEL_COLOR[level];
    const beat = ENTERS.reduce((sum, b) => sum + hit(t, b, 220), 0);
    const dive = inExpo(span(t, PUSH + 100, BOOM));
    effortWord(t);
    g.save();
    camera((1 + 0.06 * hit(t, ULTRA, 160)) * (1 + 0.03 * span(t, LEVELS, PUSH)) * (1 + 11 * dive), 0, 0, 0, cx, by);
    if (t >= SQUASH + 120) {
      g.save();
      g.translate(cx, by);
      g.scale(1, 0.3);
      glow(g, 0, 0, barW * 0.62, color, (0.14 + 0.16 * beat) * span(t, SQUASH + 120, LEVELS));
      g.restore();
    }
    if (t >= SQUASH + 150) {
      const [ls, le] = lineSpan(t);
      if (t < LEVELS) {
        // EFFORT's colours, wiped to low's yellow from the left.
        const k = outExpo(span(t, SQUASH + 150, LEVELS + 60));
        const thick = lerp(lineH * 2.4, lineH, k);
        line(ls, le, by, effortFill(ls, le - ls), '#ffffff', thick);
        const wipe = span(t, SQUASH + 260, LEVELS);
        line(ls, lerp(ls, le, inOutCubic(wipe)), by, BAR.low, BAR.low, thick);
      } else {
        const style =
          level === 'max'
            ? flow(ls, le, BAR_RAINBOW, 320 * s, (t - (LEVELS + 4 * STEP)) * 0.25 * s)
            : level === 'xhigh'
              ? flow(ls, le, [BAR.xhigh, BAR.shimmer], 200 * s, lt * 0.2 * s)
              : LEVEL_COLOR[level];
        // A new level is wiped in from the word.
        const prev = i > 0 && lt < 140 ? LEVEL_COLOR[LEVEL_NAMES[i - 1]] : null;
        if (prev) line(ls, le, by, prev, prev, lineH);
        line(ls, prev ? lerp(ls, le, outExpo(lt / 140)) : le, by, style, level === 'max' ? '#FFE27A' : LEVEL_COLOR[level], lineH);
        if (t < ULTRA + 200) {
          if (level === 'low') strike(lt, ls, le);
          else if (level === 'medium') ripple(lt, ls, le);
          else if (level === 'high') ruler(lt, ls, le);
          else if (level === 'xhigh') xglint(lt, ls, le);
        }
        surge(t, ls, le);
        // The word, rolled over on each beat.
        const swap = outExpo(span(lt, 0, 170));
        g.save();
        g.beginPath();
        g.rect(bx0 - fsW, by - fsW * 0.8, ls - bx0 + fsW, fsW * 1.6);
        g.clip();
        if (i > 0 && swap < 1) {
          g.globalAlpha = 1 - swap;
          word(LEVEL_NAMES[i - 1], bx0, by - fsW * 1.1 * swap, STEP + lt, t);
          g.globalAlpha = 1;
        }
        word(level, bx0, by + fsW * 1.1 * (1 - (i > 0 ? swap : 1)), lt, t, i > 0 ? level.length : Math.floor(span(t, LEVELS - 40, LEVELS + 80) * 3) + 1);
        g.restore();
      }
    }
    const pose = petPose(t);
    if (pose) {
      const air = clamp((feet - pose.y) / (petU * 3));
      g.save();
      g.translate(petX, feet + petU * 0.4);
      g.scale(1, 0.22);
      const sh = g.createRadialGradient(0, 0, 0, 0, 0, petU * 7 * (1 - 0.4 * air));
      sh.addColorStop(0, `rgba(0, 0, 0, ${0.55 * (1 - 0.5 * air)})`);
      sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = sh;
      g.fillRect(-petU * 8, -petU * 8, petU * 16, petU * 16);
      g.restore();
      const look = petLook(t);
      if (look.mode === 3) glow(g, petX, feet - PET_H * petU * 0.5, PET_W * petU * 0.9, BAR.hot, 0.35 + 0.2 * Math.sin(t / 50));
      drawPet(g, pose, look, t / 1000);
      if (t >= ULTRA && t < PUSH + 100) lightning(t);
      for (const at of [LAND, ...HOPS.map((b) => b + 260)]) {
        const k = span(t, at, at + 420);
        if (k <= 0 || k >= 1) continue;
        for (const side of [-1, 1]) glow(g, petX + side * petU * (5 + 6 * outCubic(k)), feet - petU * 0.3, petU * (1.2 + 2 * k), petLook(t).color, 0.5 * (1 - k));
      }
    }
    infoRow(t);
    promptBox(t);
    title(t);
    g.restore();
  };

  /* ------------------------------------------------------------------ after the burst */

  const BURST_TINTS = [BAR.low, BAR.medium, BAR.high, BAR.xhigh, ...BAR_RAINBOW, BAR.ultra, O.greenLight, '#ffffff'];
  const burst = (() => {
    const r = rng(99);
    return Array.from({ length: 120 }, () => ({
      a: r() * TAU,
      v: lerp(0.3, 1.2, r()),
      size: lerp(10, 44, r()),
      tint: BURST_TINTS[Math.floor(r() * BURST_TINTS.length)],
      spin: lerp(-4, 4, r()),
      life: lerp(380, 760, r()),
    }));
  })();
  const fall = (() => {
    const r = rng(41);
    return Array.from({ length: 130 }, () => {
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
        tint: BURST_TINTS[Math.floor(r() * BURST_TINTS.length)],
        life: lerp(700, 1000, r()),
      };
    });
  })();

  const after = (t: number) => {
    const age = t - BOOM;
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
    const gy = 1500 * Math.max(0.6, s);
    const drag = 2.1;
    for (const p of fall) {
      if (age < 0 || age > p.life) continue;
      const tau = age / 1000;
      const e = 1 - Math.exp(-drag * tau);
      g.save();
      g.translate(cx + p.x0 + (p.vx * e) / drag, cy + p.y0 + (gy * tau) / drag + ((p.vy - gy / drag) * e) / drag);
      g.rotate(p.spin * tau);
      g.scale(1, Math.max(0.12, Math.abs(Math.cos(p.flip * tau))));
      g.globalAlpha = 1 - span(age, p.life * 0.7, p.life);
      g.fillStyle = p.tint;
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      g.restore();
    }
    g.globalAlpha = 1;
  };

  /* ------------------------------------------------------------------ the cut */

  const effects = (t: number) => {
    let rgb = 0;
    let shake = 0;
    let flash = 0;
    let tint: string = '#ffffff';
    let glitch = 0;
    for (const h of HITS) {
      const dt = t - h.at;
      if (dt < 0 || dt > 900) continue;
      rgb += h.rgb * Math.exp(-dt / 85);
      shake += h.shake * Math.exp(-dt / 110);
      const f = (h.flash ?? 0) * Math.exp(-dt / 70);
      if (f > flash) {
        flash = f;
        tint = h.tint ?? '#ffffff';
      }
      if (h.glitch && dt < 110) glitch = Math.max(glitch, h.glitch * (1 - dt / 110));
    }
    // ultracode keeps the picture trembling a little; the dive shakes it hard.
    if (t >= ULTRA && t < PUSH) shake += 1.5 + 1.5 * Math.sin(t / 37);
    shake += 6 * span(t, PUSH, BOOM);
    rgb += 14 * inCubic(span(t, PUSH + 100, BOOM));
    const zoom = Math.max(
      t < MONTAGE ? 1.3 * inExpo(span(t, WHIP + 80, MONTAGE)) : 0,
      0.55 * hit(t, MONTAGE, 90),
      0.4 * hit(t, EFFORT, 110),
      0.5 * hit(t, ULTRA, 110),
      1.2 * inExpo(span(t, PUSH + 100, BOOM)),
    );
    // The line's light (flood) does most of the white; this only seals the last frames.
    const whiteout = span(t, BOOM - 70, BOOM) ** 1.5;
    if (whiteout > flash) {
      flash = whiteout;
      tint = '#ffffff';
    }
    let bars = bars0 * outCubic(span(t, 250, SWAP));
    if (t >= SQUASH) bars = lerp(bars0, bars0 * 1.5, inOutCubic(span(t, SQUASH, LEVELS))) * (1 - inCubic(span(t, PUSH, BOOM - 80)));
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
        out.fillStyle = r() < 0.5 ? 'rgba(16, 163, 127, 0.38)' : 'rgba(0, 147, 255, 0.3)';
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

  /** The efforts' colours along x, fading out upwards: the edge of the light, drawn once and stretched. */
  const fringe = () => {
    let c = sprites.get('fringe');
    if (c) return c;
    c = makeCanvas(256, 64);
    const x = c.getContext('2d')!;
    const along = x.createLinearGradient(0, 0, 256, 0);
    EFFORT_STOPS.forEach((color, j) => along.addColorStop(j / (EFFORT_STOPS.length - 1), color));
    x.fillStyle = along;
    x.fillRect(0, 0, 256, 64);
    x.globalCompositeOperation = 'destination-in';
    const fade = x.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    x.fillStyle = fade;
    x.fillRect(0, 0, 256, 64);
    // Hot towards the core, so the colours melt into its white.
    x.globalCompositeOperation = 'lighter';
    const hot = x.createLinearGradient(0, 0, 0, 64);
    hot.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    hot.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
    x.fillStyle = hot;
    x.fillRect(0, 0, 256, 64);
    sprites.set('fringe', c);
    return c;
  };

  /** The dive: the line opens like a door left ajar, and its light floods the screen up to the burst. */
  const flood = (t: number) => {
    const k = span(t, PUSH + 140, BOOM);
    if (k <= 0 || t >= BOOM) return;
    const e = inExpo(k);
    const half = lineH * 0.6 + H * 0.6 * e;
    const soft = (30 + 150 * e) * s + H * 0.22 * e;
    const edge = fringe();
    out.save();
    // The coloured edges, above and below…
    out.globalCompositeOperation = 'lighter';
    out.globalAlpha = 0.55 + 0.45 * k;
    out.drawImage(edge, 0, by - half - soft, W, soft);
    out.translate(0, by + half + soft);
    out.scale(1, -1);
    out.drawImage(edge, 0, 0, W, soft);
    out.restore();
    // …of a white core that opens.
    out.globalAlpha = Math.min(1, 0.55 + 1.4 * k);
    out.fillStyle = '#ffffff';
    // A pixel over the edges, or a dark seam shows between the two.
    out.fillRect(0, by - half - 1, W, half * 2 + 2);
    out.globalAlpha = 1;
  };

  const caption = (t: number) => {
    if (t >= MONTAGE && t < SLAMS) return EFFORTS[Math.min(EFFORTS.length - 1, Math.floor((t - MONTAGE) / SHOT))].fig;
    if (t >= TITLE) return 'clawd-bar · out now';
    if (t >= ULTRA) return 'clawd-bar · ultracode';
    if (t >= LEVELS) return `clawd-bar · ${LEVEL_NAMES[levelIndex(t)]}`;
    return '';
  };

  const hud = (t: number, bars: number) => {
    out.fillStyle = '#0a0a0a';
    out.fillRect(0, 0, W, bars);
    out.fillRect(0, H - bars, W, bars);
    if (bars < 22) return;
    const size = clamp(12 * s, 9, 13);
    out.font = `500 ${size}px ${MONO}`;
    out.textBaseline = 'middle';
    out.globalAlpha = 0.62 * span(bars, 22, 40);
    out.fillStyle = O.text;
    const pad = Math.max(14, W * 0.03);
    const frames = Math.floor((t % 1000) / 40);
    out.textAlign = 'left';
    out.fillText(`TC 00:00:${String(Math.floor(t / 1000)).padStart(2, '0')}:${String(frames).padStart(2, '0')}`, pad, bars / 2);
    out.textAlign = 'right';
    out.fillText('DAY 13 · ADVENT 2026', W - pad, bars / 2);
    out.textAlign = 'left';
    out.fillText(caption(t), pad, H - bars / 2);
    out.textAlign = 'right';
    out.fillText('13 / 25', W - pad, H - bars / 2);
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
      if (t < SWAP) drawChips(t);
      else if (t < MONTAGE) intro(t);
      else if (t < SLAMS) SHOTS[Math.min(SHOTS.length - 1, Math.floor((t - MONTAGE) / SHOT))]((t - MONTAGE) % SHOT);
      else if (t < EFFORT) {
        warp(t);
        const i = Math.min(WORDS.length - 1, Math.floor((t - SLAMS) / SLAM));
        slam(i, t - SLAMS - i * SLAM);
      } else if (t < SQUASH) {
        warp(t);
        effortWord(t);
      } else if (t < BOOM) barScene(t);
      else after(t);

      if (opaque && fx.zoom > 0.01) zoomBlur(fx.zoom, cx, t >= SQUASH ? by : cy);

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
      flood(t);
      // Flashes, then the white of the burst clearing over the opened day.
      const light = t >= BOOM ? 1 - outCubic(span(t, BOOM, BOOM + 850)) : fx.flash;
      if (light > 0.004) {
        out.globalAlpha = Math.min(1, light);
        out.fillStyle = t >= BOOM ? '#ffffff' : fx.tint;
        out.fillRect(0, 0, W, H);
        out.globalAlpha = 1;
      }
    },
    /** The webfonts have arrived: measure the type again. */
    refit() {
      refit();
      wordWidths.clear();
    },
    /** Gives the canvases' memory back at once (Safari counts it until they are collected). */
    dispose() {
      for (const c of [frame, buffer, picture?.sharp, picture?.soft, ...(channels ?? []).map((x) => x.c), ...sprites.values()]) {
        if (c) c.width = c.height = 0;
      }
      sprites.clear();
    },
  };
}
