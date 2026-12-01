/*
 * The door of day 2 opening into a nebula, with the same options and controls as openingFx.ts.
 * Clouds of rose, violet and periwinkle wind into a spiral around the door, turning faster and faster,
 * fall into the glowing heart, then blow out as a burst of coloured gas.
 *
 * Timeline in ms: the door floats up, the nebula gathers and spins up, implodes, then bursts.
 */

import type { Rect } from './openingFx';

const LIFT_MS = 550;
const IMPLODE_AT = 1750;
const BOOM_AT = 2300;
const END_AT = 3900;

const TAU = Math.PI * 2;
const CLOUDS = ['#ff8fd0', '#a77bff', '#7f95ff', '#d99bff', '#6a4bd6'];
const LIGHTS = ['#ffffff', '#f6d2ff', '#c9a6ff', '#ff9fd8', '#a9c2ff'];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const outExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const inOutSine = (k: number) => -(Math.cos(Math.PI * k) - 1) / 2;

function sprite(size: number, draw: (c: CanvasRenderingContext2D, half: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.translate(size / 2, size / 2);
  draw(c, size / 2);
  return canvas;
}

/** A puff of gas: soft blobs heaped together, faded to nothing at the edge so it never shows a border. */
function puff(color: string) {
  return sprite(256, (c, h) => {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU);
      const d = rand(0, h * 0.42);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const r = rand(h * 0.22, h * 0.5);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `${color}30`);
      g.addColorStop(0.5, `${color}18`);
      g.addColorStop(1, `${color}00`);
      c.fillStyle = g;
      c.fillRect(-h, -h, h * 2, h * 2);
    }
    c.globalCompositeOperation = 'destination-in';
    const edge = c.createRadialGradient(0, 0, h * 0.35, 0, 0, h);
    edge.addColorStop(0, '#000');
    edge.addColorStop(1, '#0000');
    c.fillStyle = edge;
    c.fillRect(-h, -h, h * 2, h * 2);
  });
}

function glowSprite(color: string) {
  return sprite(64, (c, h) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, h);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, color);
    g.addColorStop(0.45, `${color}40`);
    g.addColorStop(1, `${color}00`);
    c.fillStyle = g;
    c.fillRect(-h, -h, h * 2, h * 2);
  });
}

/** A cloud of the nebula, turning about the door. */
interface Cloud {
  angle: number;
  radius: number;
  spin: number;
  size: number;
  rot: number;
  turn: number;
  alpha: number;
  born: number;
  look: HTMLCanvasElement;
}

/** Gas thrown out by the burst. */
interface Plume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  alpha: number;
  look: HTMLCanvasElement;
}

/** A far star behind the nebula. */
interface Twinkle {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  born: number;
  color: string;
}

/** Bright dust carried out by the burst. */
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  phase: number;
  color: string;
}

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

export function playNebulaOpening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const ctx = canvas.getContext('2d')!;
  const W = innerWidth;
  const H = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);

  const cw = card.offsetWidth;
  const cx = W / 2;
  const cy = H / 2;
  const reach = Math.hypot(W, H) / 2;
  const density = clamp((W * H) / (1440 * 900), 0.45, 1.15);
  const unit = cw / 360;
  const speedScale = clamp(reach / 850, 0.6, 1.3);

  const looks = new Map(CLOUDS.map((color) => [color, [puff(color), puff(color), puff(color)]]));
  const glow = new Map(LIGHTS.map((color) => [color, glowSprite(color)]));

  /* Two spiral arms, wound loosely, plus a haze filling the space between them. */
  const clouds: Cloud[] = [];
  const count = Math.round(140 * density);
  for (let i = 0; i < count; i++) {
    const haze = i % 3 === 2;
    const u = Math.random();
    const radius = haze ? rand(0.2, 0.95) : lerp(0.2, 0.9, u);
    const angle = haze ? rand(0, TAU) : (i % 2) * Math.PI + u * 3.2 + rand(-0.22, 0.22);
    const color = radius < 0.4 && Math.random() < 0.5 ? '#ff8fd0' : pick(CLOUDS);
    clouds.push({
      angle,
      radius: radius * reach * 0.85,
      /* Inner clouds turn faster, as in a galaxy. */
      spin: 0.35 + 0.5 * (1 - radius),
      size: (haze ? rand(1.2, 2) : rand(0.8, 1.5)) * cw * (0.6 + 0.4 * radius),
      rot: rand(0, TAU),
      turn: rand(-0.4, 0.4),
      alpha: haze ? rand(0.22, 0.35) : rand(0.4, 0.7),
      born: 60 + radius * 700 + rand(0, 200),
      look: pick(looks.get(color)!),
    });
  }

  const twinkles: Twinkle[] = Array.from({ length: Math.round(110 * density) }, () => ({
    x: rand(0, W),
    y: rand(0, H),
    size: rand(6, 15),
    phase: rand(0, TAU),
    speed: rand(1, 2.5),
    born: rand(150, 1200),
    color: pick(LIGHTS),
  }));

  const plumes: Plume[] = [];
  const motes: Mote[] = [];

  let t = 0;
  let last = 0;
  let raf = 0;
  let boomed = false;

  const dot = (color: string, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.004 || size <= 0.2) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow.get(color)!, x - size / 2, y - size / 2, size, size);
  };

  const cloud = (look: HTMLCanvasElement, x: number, y: number, size: number, rot: number, alpha: number) => {
    if (alpha <= 0.004 || size <= 1) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.drawImage(look, -size / 2, -size / 2, size, size);
    ctx.restore();
  };

  /** The spiral spins up while it gathers and whirls as it falls in. */
  const advance = (dt: number, gather: number, implode: number) => {
    const s = dt / 1000;
    const pace = 1 + 2.5 * gather ** 2 + 7 * implode ** 2;
    for (const c of clouds) {
      c.angle += c.spin * pace * s;
      c.rot += c.turn * pace * s;
    }
  };

  const drawClouds = (implode: number, burst: number, fade: number) => {
    /* Screen rather than add: the clouds pile up into colour instead of burning to white. */
    ctx.globalCompositeOperation = 'screen';
    for (const c of clouds) {
      const grown = outCubic(span(t, c.born, c.born + 800));
      if (grown <= 0) continue;
      /* Drawn in while they appear, sucked into the heart, then flung out by the burst. */
      const r = c.radius * lerp(1.35, 1, grown) * (1 - 0.8 * implode ** 2) * lerp(1, 3.2, burst);
      const x = cx + Math.cos(c.angle) * r;
      const y = cy + Math.sin(c.angle) * r * 0.68;
      const size = c.size * (0.75 + 0.25 * grown) * (1 - 0.35 * implode) * (1 + 0.9 * burst);
      /* Thinner over the door, so the number stays readable until the fall. */
      const clear = lerp(0.35, 1, Math.max(implode, span(r, cw * 0.3, cw * 0.9)));
      cloud(c.look, x, y, size, c.rot, c.alpha * grown * fade * clear * (1 + 0.6 * implode));
    }
    ctx.globalCompositeOperation = 'lighter';
  };

  const drawTwinkles = (fade: number) => {
    for (const s of twinkles) {
      const shown = span(t, s.born, s.born + 500);
      const blink = 0.55 + 0.45 * Math.sin((t / 1000) * s.speed * 2 + s.phase);
      dot(s.color, s.x, s.y, s.size, shown * blink * fade * 0.85);
    }
  };

  /** The heart of the nebula: layered light, beating faster as it fills. */
  const heart = (x: number, y: number, k: number, beat: number) => {
    const size = cw * (0.35 + 0.9 * k) * beat;
    dot('#c9a6ff', x, y, size * 3.2, 0.25 + 0.45 * k);
    dot('#ff9fd8', x, y, size * 1.7, 0.3 + 0.6 * k);
    dot('#f6d2ff', x, y, size, 0.4 + 0.6 * k);
    dot('#ffffff', x, y, size * 0.45, 0.3 + 0.7 * k);
  };

  const burst = () => {
    const gas = Math.round(55 * density);
    for (let i = 0; i < gas; i++) {
      const a = rand(0, TAU);
      const speed = rand(350, 1300) * speedScale;
      plumes.push({
        x: cx + Math.cos(a) * rand(0, cw * 0.15),
        y: cy + Math.sin(a) * rand(0, cw * 0.1),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * 0.75,
        age: 0,
        life: rand(1100, 1800),
        size: rand(0.5, 1.1) * cw,
        rot: rand(0, TAU),
        alpha: rand(0.5, 0.85),
        look: pick(looks.get(pick(CLOUDS))!),
      });
    }
    const dust = Math.round(220 * density);
    for (let i = 0; i < dust; i++) {
      const a = rand(0, TAU);
      const speed = rand(300, 1800) * speedScale;
      motes.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * 0.8,
        age: 0,
        life: rand(900, 1800),
        size: rand(6, 20),
        phase: rand(0, TAU),
        color: pick(LIGHTS),
      });
    }
  };

  const drawPlumes = (dt: number) => {
    const s = dt / 1000;
    const keep = Math.exp(-2.4 * s);
    ctx.globalCompositeOperation = 'screen';
    for (let i = plumes.length - 1; i >= 0; i--) {
      const p = plumes[i];
      p.age += dt;
      const q = p.age / p.life;
      if (q >= 1) {
        plumes.splice(i, 1);
        continue;
      }
      p.vx *= keep;
      p.vy *= keep;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += 0.6 * s;
      cloud(p.look, p.x, p.y, p.size * (1 + 2.2 * outCubic(q)), p.rot, p.alpha * (1 - q) ** 1.6);
    }
    ctx.globalCompositeOperation = 'lighter';
  };

  const drawMotes = (dt: number) => {
    const s = dt / 1000;
    const keep = Math.exp(-2 * s);
    for (let i = motes.length - 1; i >= 0; i--) {
      const p = motes[i];
      p.age += dt;
      const q = p.age / p.life;
      if (q >= 1) {
        motes.splice(i, 1);
        continue;
      }
      p.vx *= keep;
      p.vy *= keep;
      p.x += p.vx * s;
      p.y += p.vy * s;
      const blink = 0.6 + 0.4 * Math.sin(p.age / 90 + p.phase);
      dot(p.color, p.x, p.y, p.size * (1 - 0.4 * q), (1 - q) ** 1.5 * blink);
    }
  };

  const frame = (now: number) => {
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    t += dt;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    const gather = span(t, 100, IMPLODE_AT);
    const implode = t < BOOM_AT ? span(t, IMPLODE_AT, BOOM_AT) : 0;
    const age = t - BOOM_AT;
    const after = (ms: number, delay = 0) => span(age, delay, delay + ms);
    const flung = t < BOOM_AT ? 0 : outExpo(after(1500));
    const fade = t < BOOM_AT ? 1 : (1 - after(1100, 50)) ** 1.6;

    veil.style.opacity = String(t < BOOM_AT ? 0.88 * span(t, 0, 500) : 0.88 * (1 - span(age, 150, 1000)));

    advance(dt, gather, implode);
    drawTwinkles(fade);
    drawClouds(implode, flung, fade);

    if (t < BOOM_AT) {
      /* The door: floats up to the middle, sways, then is pulled into the heart and turns to light. */
      const lift = inOutSine(span(t, 0, LIFT_MS));
      const from = origin.width / cw;
      const sway = span(t, LIFT_MS * 0.6, LIFT_MS + 400) * (1 - implode);
      const scale = lerp(from, 1, lift) * (1 + 0.06 * gather) * (1 - 0.3 * implode ** 2);
      const dx = lerp(origin.x + origin.width / 2 - cx, 0, lift);
      const dy = lerp(origin.y + origin.height / 2 - cy, 0, lift) - Math.sin(lift * Math.PI) * 40 + Math.sin(t / 420) * 6 * unit * sway;
      const roll = Math.sin(t / 650) * 0.03 * sway + implode ** 2 * 0.25;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${roll}rad) scale(${scale})`;
      card.style.opacity = String(1 - span(t, BOOM_AT - 160, BOOM_AT));
      card.style.setProperty('--charge', Math.max(gather, implode).toFixed(3));
      card.style.setProperty('--white', (implode ** 1.3).toFixed(3));

      const beat = 1 + (0.1 + 0.12 * gather) * Math.sin(t / lerp(170, 45, Math.max(gather * 0.5, implode)));
      heart(cx + dx, cy + dy, 0.35 * gather + 0.65 * implode, beat);
    } else {
      if (!boomed) {
        boomed = true;
        card.style.visibility = 'hidden';
        burst();
        onBoom();
      }
      /* The flash, tinted with the nebula. */
      const flash = (1 - after(550)) ** 2.2;
      if (flash > 0) {
        ctx.globalAlpha = flash * 0.85;
        ctx.fillStyle = '#f6e0ff';
        ctx.fillRect(0, 0, W, H);
      }
      dot('#ff9fd8', cx, cy, reach * 2.2 * outExpo(after(700)), 0.55 * (1 - after(1100)) ** 2);
      dot('#c9a6ff', cx, cy, reach * 1.4 * outExpo(after(500)), 0.7 * (1 - after(800)) ** 2);
      dot('#ffffff', cx, cy, cw * 1.6 * (1 + after(300)), (1 - after(450)) ** 2);
      drawPlumes(dt);
      drawMotes(dt);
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
