/*
 * The door of day 3 gets hacked: violet code rain falls over a darkened sky while a terminal under the door
 * types out the break-in, the door glitches, ACCESS GRANTED tears across the screen and the lock gives way.
 * Same options and controls as openingFx.ts; drawn on a 2D canvas.
 *
 * Timeline in ms: the door floats up and the rain builds, the log types, the bar fills, access is granted,
 * then the screen tears and the rain is flung away.
 */

import type { Rect } from '../openingFx';

const LIFT_MS = 820;
const GRANT_AT = 2500;
const BOOM_AT = 2950;
const END_AT = 4150;
const CELL_W = 15;
const CELL_H = 18;
const GLYPHS = '01{}[]<>/\\|=+*#%@$&:;?!~^ABCDEFabcdef';
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const BAR = 24;

const LOG = [
  { at: 700, text: '> ssh root@door-03 ', result: 'CONNECTED' },
  { at: 1050, text: '> scanning the lock ', result: 'WEAK' },
  { at: 1400, text: '> bypassing the firewall ', result: 'OK' },
  { at: 1750, text: '> injecting the payload ', result: 'OK' },
];
const TYPE_MS = 15;
const DOTS_TO = 30;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Overshoots a little, then settles: the door lands with weight. */
const outBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

interface Drop {
  x: number;
  y: number;
  speed: number;
  chars: string[];
  /** The column joins the rain once the rain is denser than this. */
  gate: number;
}

export function playHackOpening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const ctx = canvas.getContext('2d')!;
  const W = innerWidth;
  const H = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);

  const cw = card.offsetWidth;
  const ch = cw / 1.6;
  const cx = W / 2;
  const cy = H / 2;
  const unit = cw / 360;

  const drops: Drop[] = Array.from({ length: Math.ceil(W / CELL_W) }, (_, i) => {
    const len = 7 + ((Math.random() * 16) | 0);
    return {
      x: i * CELL_W,
      y: -rand(0, H * 1.2),
      speed: rand(200, 460),
      chars: Array.from({ length: len }, glyph),
      gate: Math.random(),
    };
  });

  let t = 0;
  let last = 0;
  let raf = 0;
  let boomed = false;
  /** Where the door has been, drawn as fading wireframe copies while it flies. */
  const ghosts: { x: number; y: number; s: number; rot: number }[] = [];

  const drawGhosts = (strength: number) => {
    ctx.lineWidth = 1.5;
    ghosts.forEach((g, i) => {
      const a = (1 - i / ghosts.length) * 0.5 * strength;
      if (a < 0.02) return;
      ctx.save();
      ctx.translate(cx + g.x, cy + g.y);
      ctx.rotate(g.rot);
      const w = cw * g.s;
      const h = ch * g.s;
      ctx.globalAlpha = a;
      ctx.strokeStyle = i % 2 ? '#4ad7ff' : '#a78bfa';
      ctx.strokeRect(-w / 2 + (i % 2 ? 4 : -4), -h / 2, w, h);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  };

  const drawRain = (dt: number, density: number, fast: number, fade: number, hole: number) => {
    ctx.font = `${CELL_H - 3}px ${MONO}`;
    ctx.textBaseline = 'top';
    for (const d of drops) {
      d.y += (d.speed * fast * dt) / 1000;
      if (d.y - d.chars.length * CELL_H > H) {
        d.y = -rand(0, H * 0.4);
        d.speed = rand(200, 460);
      }
      if (d.gate > density) continue;
      // The glyphs shimmer as they fall.
      if (Math.random() < 0.18) d.chars[(Math.random() * d.chars.length) | 0] = glyph();
      const behindCard = Math.abs(d.x + CELL_W / 2 - cx) < cw / 2 + 12;
      for (let k = 0; k < d.chars.length; k++) {
        const y = d.y - k * CELL_H;
        if (y < -CELL_H || y > H) continue;
        let a = (1 - k / d.chars.length) ** 1.6 * fade;
        // The rain stays dim over the door, so the door still reads.
        if (behindCard && Math.abs(y + CELL_H / 2 - cy) < ch / 2 + 12) a *= 1 - 0.8 * hole;
        if (a < 0.03) continue;
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = k === 0 ? '#f3efff' : '#a78bfa';
        ctx.fillText(d.chars[k], d.x, y);
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawLog = () => {
    const size = clamp(13 * Math.max(unit, 0.8), 11, 15);
    const lineH = size * 1.55;
    const width = Math.min(W - 24, Math.max(cw, 330));
    const x0 = cx - width / 2;
    const y0 = cy + ch / 2 + 26;
    const lines: { text: string; result?: string; bar?: boolean }[] = [];
    for (const e of LOG) {
      if (t < e.at) break;
      const full = e.text + '.'.repeat(Math.max(2, DOTS_TO - e.text.length));
      const shown = Math.floor((t - e.at) / TYPE_MS);
      lines.push({ text: full.slice(0, shown), result: shown >= full.length + 8 ? e.result : undefined });
    }
    if (t >= 2000) {
      const p = span(t, 2000, GRANT_AT - 100);
      const n = Math.round(p * BAR);
      lines.push({ text: `> decrypting day 03 [${'█'.repeat(n)}${'░'.repeat(BAR - n)}] ${Math.round(p * 100)}%`, bar: true });
    }
    if (!lines.length) return;
    const boxH = lines.length * lineH + 18;
    ctx.fillStyle = 'rgb(6 3 22 / 0.78)';
    ctx.fillRect(x0 - 12, y0 - 10, width + 24, boxH);
    ctx.strokeStyle = 'rgb(167 139 250 / 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 11.5, y0 - 9.5, width + 23, boxH - 1);
    ctx.font = `${size}px ${MONO}`;
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => {
      const y = y0 + i * lineH;
      ctx.fillStyle = l.bar ? '#f3efff' : '#b9a8ff';
      ctx.fillText(l.text, x0, y);
      if (l.result) {
        ctx.fillStyle = '#4ade80';
        ctx.fillText(` [ ${l.result} ]`, x0 + ctx.measureText(l.text).width, y);
      }
    });
    if (t < GRANT_AT && Math.floor(t / 420) % 2 === 0) {
      const last = lines[lines.length - 1];
      ctx.fillStyle = '#f3efff';
      ctx.fillRect(x0 + ctx.measureText(last.text + (last.result ? ` [ ${last.result} ]` : '')).width + 3, y0 + (lines.length - 1) * lineH, size * 0.55, size);
    }
  };

  /** ACCESS GRANTED, split in three colours and shaking. */
  const drawGranted = (age: number, out: number) => {
    const size = clamp(cw * 0.105, 20, 44);
    ctx.font = `700 ${size}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shake = age < 700 ? (1 - age / 700) * 14 * unit : 2 * unit;
    const jx = rand(-shake, shake);
    const jy = rand(-shake, shake) * 0.4;
    const split = (6 + (age < 700 ? 12 : 0)) * unit;
    const on = age < 500 ? Math.random() < 0.82 : true;
    if (!on) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.9 * out;
    ctx.fillStyle = '#ff4d8d';
    ctx.fillText('ACCESS GRANTED', cx + jx - split, cy + jy);
    ctx.fillStyle = '#4ad7ff';
    ctx.fillText('ACCESS GRANTED', cx + jx + split, cy + jy);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('ACCESS GRANTED', cx + jx, cy + jy);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
  };

  /** Slices of what is already drawn slide sideways, and bars of colour flash across. */
  const tear = (power: number) => {
    if (power <= 0.02) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const n = Math.ceil(power * 6);
    for (let i = 0; i < n; i++) {
      const sy = Math.floor(rand(0, canvas.height - 40));
      const sh = Math.floor(rand(6, 60) * ratio);
      const dx = Math.round(rand(-90, 90) * power * ratio);
      ctx.drawImage(canvas, 0, sy, canvas.width, sh, dx, sy, canvas.width, sh);
    }
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = rand(0.08, 0.3) * power;
      ctx.fillStyle = Math.random() < 0.3 ? '#4ade80' : '#a78bfa';
      ctx.fillRect(0, rand(0, canvas.height), canvas.width, rand(2, 16) * ratio);
    }
    ctx.restore();
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    t += dt;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const age = t - BOOM_AT;
    const density = t < BOOM_AT ? 0.1 + 0.8 * span(t, 150, 1700) : 1;
    const fast = t < BOOM_AT ? 1 + 0.6 * span(t, 1500, GRANT_AT) : 2.5 + 3 * span(age, 0, 900);
    const fade = t < BOOM_AT ? span(t, 0, 500) : 1 - span(age, 250, 1150);
    drawRain(dt, density, fast, fade, t < BOOM_AT ? 1 : 1 - span(age, 0, 200));

    if (t < BOOM_AT) {
      drawLog();
      if (t >= GRANT_AT) drawGranted(t - GRANT_AT, 1 - span(t, BOOM_AT - 150, BOOM_AT));
      // The glitches get stronger as the break-in goes on, and tear at the grant.
      const ramp = span(t, 1200, GRANT_AT);
      const burstTear = t >= GRANT_AT ? 0.6 + 0.4 * Math.random() : 0;
      if (Math.random() < 0.12 + 0.5 * ramp) tear(Math.max(burstTear, 0.15 + 0.35 * ramp));
    } else {
      // The lock gives way: a violet-white flash and a last tear.
      const flash = (1 - span(age, 0, 600)) ** 2;
      if (flash > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) / 2);
        g.addColorStop(0, `rgb(246 242 255 / ${0.95 * flash})`);
        g.addColorStop(0.5, `rgb(167 139 250 / ${0.5 * flash})`);
        g.addColorStop(1, 'rgb(167 139 250 / 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      tear((1 - span(age, 0, 700)) ** 1.5);
    }

    veil.style.opacity = String(t < BOOM_AT ? 0.94 * span(t, 0, 500) : 0.94 * (1 - span(age, 200, 1100)));

    if (t < BOOM_AT) {
      const flight = span(t, 0, LIFT_MS);
      // Rises fast, overshoots the middle a touch and settles; the plain 0 to 1 drives the arc and the tilt.
      const lift = outBack(outCubic(flight) * 0.35 + flight * 0.65);
      const from = origin.width / cw;
      const grant = span(t, GRANT_AT, BOOM_AT);
      const trouble = span(t, 900, GRANT_AT);
      const scale = lerp(from, 1, lift) * (1 + 0.04 * trouble) * (1 - 0.25 * grant ** 2);
      let dx = lerp(origin.x + origin.width / 2 - cx, 0, lift);
      let dy = lerp(origin.y + origin.height / 2 - cy, 0, lift) - Math.sin(flight * Math.PI) * 70;
      // From the break-in on, the door stutters sideways.
      const jitter = Math.random() < 0.15 + 0.5 * trouble ? trouble * 10 * unit + grant * 14 * unit : 0;
      dx += rand(-jitter, jitter);
      dy += rand(-jitter, jitter) * 0.35;
      // In flight the door is tipped towards where it goes and rolls level as it lands, like a card flipped across a table.
      const side = origin.x + origin.width / 2 < cx ? -1 : 1;
      const tip = (1 - flight) ** 2;
      const pose = `perspective(900px) rotateX(${tip * 38}deg) rotateY(${tip * 32 * side}deg) rotate(${tip * 0.35 * side}rad)`;
      card.style.transform = `translate(${dx}px, ${dy}px) ${pose} skewX(${rand(-jitter, jitter) * 0.5}deg) scale(${scale})`;
      ghosts.unshift({ x: dx, y: dy, s: scale, rot: tip * 0.35 * side });
      ghosts.length = Math.min(ghosts.length, flight < 1 ? 9 : Math.max(0, ghosts.length - 1));
      drawGhosts(1 - flight * 0.4);
      card.style.opacity = String(Math.random() < trouble * 0.12 ? 0.55 : 1 - span(t, BOOM_AT - 150, BOOM_AT));
      card.style.setProperty('--charge', Math.max(span(t, 300, 1700), trouble).toFixed(3));
      card.style.setProperty('--white', (grant ** 1.6).toFixed(3));
    } else if (!boomed) {
      boomed = true;
      card.style.visibility = 'hidden';
      onBoom();
    }

    if (t >= END_AT) {
      onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);

  return {
    /** Jumps to the burst. */
    skip() {
      if (t < BOOM_AT) t = BOOM_AT;
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}
