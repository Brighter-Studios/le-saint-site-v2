/*
 * Day 5: the gold door opens like Fortnite's treasure reveal, in light only. The door flies to the centre while
 * the screen behind it turns to whirling gold silk; gold dust spirals into the door, which glows and trembles;
 * it bursts white, gold light floods out with turning rays, a shower of gold flakes and star glints, then the
 * day panel takes over. Same options and controls as openingFx.ts; the door keeps its look (Opening.tsx).
 *
 * Timeline in ms: lift until LIFT_MS, charge until POP_AT, glory until BOOM_AT, fade until END_AT.
 */

import type { Rect } from '../openingFx';
import { startGold } from '../goldSilk';

const LIFT_MS = 800;
const POP_AT = 2300;
const BOOM_AT = 3900;
const END_AT = 4900;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const outBack = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

/** Gold dust: drawn in while the door charges, blown out by the burst. */
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
  drag: number;
  /** Pull towards the door, with a turn, while charging. */
  pull: number;
}

/** A gold flake falling after the burst, turning over as it falls. */
interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  spin: number;
  flip: number;
  flipRate: number;
  tint: number;
}

/** A four-point star that flashes once. */
interface Glint {
  x: number;
  y: number;
  size: number;
  at: number;
  life: number;
}

export function playGoldOpening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const ctx = canvas.getContext('2d')!;
  const W = innerWidth;
  const H = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);

  // The gold screen, under the door.
  const skyCanvas = document.createElement('canvas');
  skyCanvas.className = 'bv-opening__goldsky';
  canvas.parentElement!.insertBefore(skyCanvas, card);
  const sky = startGold(skyCanvas, { light: 0.4, maxHeight: 540 });
  sky.setMoving(true);

  const cw = card.offsetWidth;
  const ch = cw / 1.6;
  const cx = W / 2;
  const cy = H / 2;
  const reach = Math.hypot(W, H) / 2;
  const unit = Math.max(0.7, cw / 360);

  const motes: Mote[] = [];
  const flakes: Flake[] = [];
  const glints: Glint[] = [];

  let t = 0;
  let last = 0;
  let raf = 0;
  let popped = false;
  let boomed = false;
  let moteClock = 0;
  let glintClock = 0;

  const pop = () => {
    popped = true;
    card.style.visibility = 'hidden';
    for (let i = 0; i < 220; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(200, 1500) * unit;
      motes.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85, life: rand(600, 1600), age: 0, size: rand(1.2, 3.6), drag: 2.4, pull: 0 });
    }
    for (let i = 0; i < 90; i++) {
      const a = rand(-Math.PI, 0) + rand(-0.6, 0.6);
      const v = rand(300, 900) * unit;
      flakes.push({
        x: cx + rand(-cw / 3, cw / 3),
        y: cy + rand(-ch / 3, ch / 3),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        w: rand(4, 9) * unit,
        h: rand(2.5, 5) * unit,
        rot: rand(0, Math.PI * 2),
        spin: rand(-6, 6),
        flip: rand(0, Math.PI * 2),
        flipRate: rand(6, 14),
        tint: Math.random(),
      });
    }
  };

  /** Soft wedges of gold light turning about the centre. */
  const drawRays = (power: number, len: number) => {
    if (power < 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t / 3600);
    ctx.globalCompositeOperation = 'lighter';
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wide = i % 2 ? 0.05 : 0.1;
      const l = len * (i % 3 ? 1 : 0.75);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, l);
      g.addColorStop(0, `rgb(255 244 200 / ${0.55 * power})`);
      g.addColorStop(0.3, `rgb(255 205 90 / ${0.25 * power})`);
      g.addColorStop(1, 'rgb(255 170 40 / 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, l, a - wide, a + wide);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  const drawGlow = (r: number, alpha: number) => {
    if (alpha < 0.01) return;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgb(255 246 210 / ${alpha})`);
    g.addColorStop(0.4, `rgb(255 190 70 / ${alpha * 0.45})`);
    g.addColorStop(1, 'rgb(255 170 40 / 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  };

  const step = (dt: number) => {
    const s = dt / 1000;
    for (let i = motes.length - 1; i >= 0; i--) {
      const p = motes[i];
      p.age += dt;
      if (p.age > p.life) {
        motes.splice(i, 1);
        continue;
      }
      if (p.pull) {
        // Drawn in on a spiral: towards the door, and around it.
        const dx = cx - p.x;
        const dy = cy - p.y;
        const d = Math.max(20, Math.hypot(dx, dy));
        p.vx += ((dx / d) * p.pull + (-dy / d) * p.pull * 0.9) * s;
        p.vy += ((dy / d) * p.pull + (dx / d) * p.pull * 0.9) * s;
        if (d < ch * 0.35) p.age = Math.max(p.age, p.life - 120);
      }
      const k = Math.exp(-p.drag * s);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * s;
      p.y += p.vy * s;
    }
    for (const f of flakes) {
      f.vy += 520 * s;
      const k = Math.exp(-2.2 * s);
      f.vx *= k;
      f.vy = f.vy * k + 60 * s;
      f.x += (f.vx + Math.sin(f.flip * 0.3) * 30) * s;
      f.y += f.vy * s;
      f.rot += f.spin * s;
      f.flip += f.flipRate * s;
    }
  };

  const drawMotes = (fade: number) => {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of motes) {
      const life = 1 - p.age / p.life;
      const a = life * (p.age < 150 ? p.age / 150 : 1) * fade;
      ctx.fillStyle = `rgb(255 ${200 + 45 * life} ${110 + 110 * life} / ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + life * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawFlakes = (fade: number) => {
    for (const f of flakes) {
      if (f.y - 20 > H) continue;
      const face = Math.cos(f.flip);
      const bright = 0.5 + 0.5 * face;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.scale(1, Math.max(0.15, Math.abs(face)));
      ctx.fillStyle = `rgb(255 ${Math.round(lerp(150, 236, bright) + f.tint * 15)} ${Math.round(lerp(30, 150, bright))})`;
      ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
      ctx.restore();
    }
  };

  const drawGlints = (fade: number) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = glints.length - 1; i >= 0; i--) {
      const g = glints[i];
      const k = (t - g.at) / g.life;
      if (k >= 1) {
        glints.splice(i, 1);
        continue;
      }
      if (k < 0) continue;
      const a = Math.sin(k * Math.PI) * fade;
      const L = g.size * (0.4 + 0.6 * Math.sin(k * Math.PI));
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(k * 0.6);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const lg = ctx.createLinearGradient(-dx * L, -dy * L, dx * L, dy * L);
        lg.addColorStop(0, 'rgb(255 236 170 / 0)');
        lg.addColorStop(0.5, `rgb(255 250 225 / ${a})`);
        lg.addColorStop(1, 'rgb(255 236 170 / 0)');
        ctx.fillStyle = lg;
        if (dx) ctx.fillRect(-L, -1.2, L * 2, 2.4);
        else ctx.fillRect(-1.2, -L, 2.4, L * 2);
      }
      const r = L * 0.35;
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      halo.addColorStop(0, `rgb(255 252 235 / ${a})`);
      halo.addColorStop(1, 'rgb(255 200 90 / 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    t += dt;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);
    step(dt);

    const age = t - POP_AT;
    const out = span(t, BOOM_AT, END_AT - 150);
    const charge = span(t, LIFT_MS - 200, POP_AT);

    // The gold screen comes up behind the door, whirls harder as it charges, and blazes at the burst.
    const rise = span(t, 200, 1500);
    skyCanvas.style.opacity = String(rise * (1 - out));
    if (!popped) {
      sky.set({ light: lerp(0.4, 0.95, outCubic(rise)), swirl: 1 + 2.5 * charge ** 1.5, speed: 1 + 7 * charge ** 2, bloom: 0.35 * charge ** 2 });
    } else {
      const settle = span(age, 0, 1400);
      sky.set({ light: 1.05, swirl: lerp(3.5, 1.2, outCubic(settle)), speed: lerp(8, 1.2, outCubic(settle)), bloom: lerp(1.6, 0.35, outCubic(settle)) * (1 - out) });
    }

    if (!popped) {
      drawGlow(cw * (0.8 + 0.6 * charge), 0.15 + 0.5 * charge);
      drawRays(charge ** 1.6 * 0.6, reach * (0.4 + 0.4 * charge));

      // Gold dust gathers from the whole screen and spirals into the door, faster and faster.
      moteClock += dt * (0.3 + 4 * charge) * span(t, 400, 700);
      while (moteClock > 16) {
        moteClock -= 16;
        const a = rand(0, Math.PI * 2);
        const d = rand(0.55, 1) * reach;
        motes.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: 0, vy: 0, life: rand(1200, 1800), age: 0, size: rand(1, 2.8), drag: 1.6, pull: rand(900, 1500) * unit });
      }

      const flight = span(t, 0, LIFT_MS);
      const lift = outBack(outCubic(flight) * 0.35 + flight * 0.65);
      const from = origin.width / cw;
      const dx = lerp(origin.x + origin.width / 2 - cx, 0, lift);
      const dy = lerp(origin.y + origin.height / 2 - cy, 0, lift) - Math.sin(flight * Math.PI) * 60;
      // It trembles, harder and harder, and swells just before it breaks.
      const shake = charge ** 2;
      const tremble = Math.sin(t / 23) * 2.2 * shake + Math.sin(t / 37) * 1.4 * shake;
      const swell = 1 + 0.05 * charge + 0.12 * span(t, POP_AT - 260, POP_AT) ** 2;
      const side = origin.x + origin.width / 2 < cx ? -1 : 1;
      const tip = (1 - flight) ** 2;
      card.style.transform = `translate(${dx + rand(-1, 1) * 3 * shake}px, ${dy + rand(-1, 1) * 3 * shake}px) perspective(900px) rotateX(${tip * 34}deg) rotateY(${tip * 28 * side}deg) rotate(${tremble}deg) scale(${lerp(from, 1, lift) * swell})`;
      card.style.setProperty('--charge', charge.toFixed(3));
      card.style.setProperty('--white', (span(t, POP_AT - 420, POP_AT) ** 1.5).toFixed(3));
      if (t >= POP_AT) pop();
    } else {
      drawRays((0.7 + 0.3 * span(age, 0, 200)) * (1 - out), reach * (0.9 + 0.2 * span(age, 0, 1500)));
      drawGlow(cw * (1.6 - 0.5 * span(age, 0, 1200)), (0.9 - 0.4 * span(age, 0, 1200)) * (1 - out));

      // Star glints flash here and there over the gold.
      glintClock += dt;
      while (glintClock > 70 && t < BOOM_AT + 300) {
        glintClock -= 70;
        const a = rand(0, Math.PI * 2);
        const d = rand(0.08, 0.9) * reach;
        glints.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8, size: rand(10, 28) * unit, at: t + rand(0, 60), life: rand(420, 750) });
      }
    }

    drawMotes(1 - out);
    drawFlakes(1 - out);
    drawGlints(1 - out);

    if (popped) {
      // The burst: a white flash, then a soft wave of gold light running out to the edges.
      const flash = (1 - span(age, 0, 700)) ** 2;
      if (flash > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
        g.addColorStop(0, `rgb(255 253 240 / ${flash})`);
        g.addColorStop(0.4, `rgb(255 214 110 / ${0.75 * flash})`);
        g.addColorStop(1, `rgb(255 170 40 / ${0.2 * flash})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      const wave = span(age, 0, 1000);
      if (wave < 1) {
        const r = outCubic(wave) * reach * 1.2;
        const band = Math.max(60, r * 0.45);
        const g = ctx.createRadialGradient(cx, cy, Math.max(0, r - band), cx, cy, r);
        g.addColorStop(0, 'rgb(255 210 90 / 0)');
        g.addColorStop(0.7, `rgb(255 230 150 / ${0.4 * (1 - wave)})`);
        g.addColorStop(1, 'rgb(255 210 90 / 0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    veil.style.opacity = String(t < BOOM_AT ? 0.95 * span(t, 0, 500) : 0.95 * (1 - out));

    if (t >= BOOM_AT && !boomed) {
      boomed = true;
      if (!popped) pop();
      onBoom();
    }
    if (t >= END_AT) {
      cleanup();
      onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const cleanup = () => {
    cancelAnimationFrame(raf);
    sky.stop();
    skyCanvas.remove();
  };

  raf = requestAnimationFrame(frame);

  return {
    /** Jumps to the burst. */
    skip() {
      if (t < BOOM_AT) {
        if (!popped) pop();
        t = BOOM_AT;
      }
    },
    stop: cleanup,
  };
}
