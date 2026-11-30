/*
 * The door opening, drawn on one canvas with additive light.
 * Same vocabulary as the title's star: meteors falling in, a four-point flash, iridescent shockwaves,
 * a flat ripple and star dust.
 *
 * Timeline in ms: the door lifts off, drinks in light, collapses, bursts, then the dust settles.
 */

export const LIFT_MS = 520;
export const CHARGE_END = 2250;
export const BOOM_AT = 2560;
export const END_AT = 4700;

const TAU = Math.PI * 2;
const COLORS = ['#ffffff', '#f6d2ff', '#c9a6ff', '#ff9fd8', '#a9c2ff', '#a8e4ff'];
const HOT = '#ffd9b8';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const outCubic = (k: number) => 1 - (1 - k) ** 3;
const outExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const inOutCubic = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

function sprite(size: number, draw: (c: CanvasRenderingContext2D, half: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.translate(size / 2, size / 2);
  draw(c, size / 2);
  return canvas;
}

/** Concave four-point star centred on the origin. */
function starShape(c: CanvasRenderingContext2D, r: number, pinch = 0.11) {
  const k = r * pinch;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(k, -k, r, 0);
  c.quadraticCurveTo(k, k, 0, r);
  c.quadraticCurveTo(-k, k, -r, 0);
  c.quadraticCurveTo(-k, -k, 0, -r);
  c.closePath();
}

/** Painted once: soft dots and sparkles in every colour of the palette. */
function makeSprites() {
  const glow = new Map<string, HTMLCanvasElement>();
  const star = new Map<string, HTMLCanvasElement>();
  for (const color of [...COLORS, HOT]) {
    glow.set(
      color,
      sprite(64, (c, h) => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, h);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.18, color);
        g.addColorStop(0.45, `${color}40`);
        g.addColorStop(1, `${color}00`);
        c.fillStyle = g;
        c.fillRect(-h, -h, h * 2, h * 2);
      }),
    );
    star.set(
      color,
      sprite(128, (c, h) => {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.6);
        g.addColorStop(0, `${color}90`);
        g.addColorStop(1, `${color}00`);
        c.fillStyle = g;
        c.fillRect(-h, -h, h * 2, h * 2);
        c.fillStyle = color;
        starShape(c, h * 0.96, 0.1);
        c.fill();
        c.fillStyle = '#fff';
        starShape(c, h * 0.46, 0.17);
        c.fill();
      }),
    );
  }
  return { glow, star };
}

/** A particle being drawn into the door along a spiral. */
interface Inflow {
  angle: number;
  from: number;
  turn: number;
  born: number;
  life: number;
  size: number;
  color: string;
  kind: 'dust' | 'star' | 'meteor';
  px: number;
  py: number;
}

/** A particle thrown out by the burst. */
interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  spin: number;
  rot: number;
  drag: number;
  color: string;
  kind: 'streak' | 'star' | 'ember';
}

/** A triangle of the door's glass. */
interface Shard {
  points: [number, number][];
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  life: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  /** Where the door sits in the calendar, in viewport pixels. */
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

export function playOpening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const ctx = canvas.getContext('2d')!;
  const W = innerWidth;
  const H = innerHeight;
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);

  const cw = card.offsetWidth;
  const ch = card.offsetHeight;
  const cx = W / 2;
  const cy = H / 2;
  const reach = Math.hypot(W, H) / 2;
  /* Fewer particles on small screens. */
  const density = clamp((W * H) / (1440 * 900), 0.45, 1.15);
  const unit = cw / 360;
  const { glow, star } = makeSprites();

  const inflow: Inflow[] = [];
  const debris: Debris[] = [];
  const shards: Shard[] = [];
  const cracks = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * TAU + rand(-0.25, 0.25);
    const points: [number, number][] = [[0, 0]];
    for (let s = 1; s <= 6; s++) {
      const r = (s / 6) * cw * 0.62;
      const a = angle + rand(-0.26, 0.26);
      points.push([Math.cos(a) * r, Math.sin(a) * r * 0.72]);
    }
    return { points, at: 1250 + i * 85 + rand(0, 90) };
  });

  let t = 0;
  let last = 0;
  let raf = 0;
  let owed = 0;
  let nextRing = 420;
  const rings: number[] = [];
  let boomed = false;

  const dot = (color: string, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.004 || size <= 0.2) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow.get(color)!, x - size / 2, y - size / 2, size, size);
  };

  const sparkle = (color: string, x: number, y: number, size: number, rot: number, alpha: number) => {
    if (alpha <= 0.004 || size <= 0.4) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.drawImage(star.get(color)!, -size / 2, -size / 2, size, size);
    ctx.restore();
  };

  /** A tapered line of light from tail to head. */
  const streak = (color: string, x0: number, y0: number, x1: number, y1: number, width: number, alpha: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy);
    if (length < 0.5 || alpha <= 0.004) return;
    const nx = (-dy / length) * width * 0.5;
    const ny = (dx / length) * width * 0.5;
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `${color}00`);
    g.addColorStop(1, color);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.closePath();
    ctx.fill();
  };

  /** Thin, wide lens flare. */
  const flare = (length: number, thickness: number, rot: number, color: string, alpha: number) => {
    if (alpha <= 0.004) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(length / 64, thickness / 64);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow.get(color)!, -32, -32);
    ctx.restore();
  };

  /** The great star of the burst: drawn as a path so its needles stay sharp at any size. */
  const nova = (color: string, r: number, rot: number, alpha: number) => {
    if (alpha <= 0.004 || r <= 1) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.2, color);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.globalAlpha = Math.min(1, alpha);
    starShape(ctx, r, 0.045);
    ctx.fill();
    ctx.restore();
  };

  /** Slow god rays turning behind the door. */
  const rays = (count: number, length: number, width: number, rot: number, alpha: number) => {
    if (alpha <= 0.004 || length <= 1) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    for (let i = 0; i < count; i++) {
      const long = length * (0.55 + 0.45 * Math.abs(Math.sin(i * 12.9898)));
      const g = ctx.createLinearGradient(0, 0, long, 0);
      const color = COLORS[1 + (i % (COLORS.length - 1))];
      g.addColorStop(0, `${color}cc`);
      g.addColorStop(1, `${color}00`);
      ctx.fillStyle = g;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(long, -long * width);
      ctx.lineTo(long, long * width);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(TAU / count);
    }
    ctx.restore();
  };

  /** Iridescent hollow ring, as around the title's star. */
  const wave = (radius: number, thickness: number, alpha: number, flat = 1, tilt = 0) => {
    if (alpha <= 0.004 || radius <= 1) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1, flat);
    const inner = Math.max(0, radius - thickness);
    const g = ctx.createRadialGradient(0, 0, inner, 0, 0, radius + thickness * 0.2);
    g.addColorStop(0, 'rgb(140 190 255 / 0)');
    g.addColorStop(0.55, 'rgb(140 190 255 / 0.35)');
    g.addColorStop(0.8, 'rgb(255 236 252 / 1)');
    g.addColorStop(0.9, 'rgb(255 150 222 / 0.55)');
    g.addColorStop(1, 'rgb(255 150 222 / 0)');
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, radius + thickness * 0.2, 0, TAU);
    ctx.arc(0, 0, inner, 0, TAU, true);
    ctx.fill();
    ctx.restore();
  };

  const spawnInflow = (k: number) => {
    const roll = Math.random();
    const kind = roll < 0.07 + k * 0.06 ? 'meteor' : roll < 0.24 ? 'star' : 'dust';
    inflow.push({
      angle: rand(0, TAU),
      from: rand(cw * 0.8, reach * (kind === 'meteor' ? 1.15 : 0.95)),
      turn: kind === 'meteor' ? rand(0.25, 0.7) : rand(0.8, 2.1),
      born: t,
      life: rand(620, 1050) * (1 - 0.4 * k),
      size: (kind === 'star' ? rand(16, 38) : kind === 'meteor' ? rand(14, 26) : rand(7, 20)) * (0.8 + 0.2 * unit),
      color: k > 0.7 && Math.random() < 0.2 ? HOT : pick(COLORS),
      kind,
      px: NaN,
      py: NaN,
    });
  };

  const drawInflow = () => {
    for (let i = inflow.length - 1; i >= 0; i--) {
      const p = inflow[i];
      /* Everything left is swallowed at once during the collapse. */
      const rush = span(t, CHARGE_END, BOOM_AT - 90);
      const q = clamp((t - p.born) / p.life + rush);
      if (q >= 1) {
        inflow.splice(i, 1);
        continue;
      }
      const fall = q ** 2.3;
      const r = lerp(p.from, cw * 0.05, fall);
      const a = p.angle + p.turn * q ** 1.6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.82;
      const alpha = Math.min(1, q * 5) * (1 - span(q, 0.86, 1));
      if (!Number.isNaN(p.px)) {
        /* The trail stretches with speed. */
        const stretch = p.kind === 'meteor' ? 7 : 3.4;
        streak(p.color, x - (x - p.px) * stretch, y - (y - p.py) * stretch, x, y, p.size * (p.kind === 'meteor' ? 0.34 : 0.2), alpha * 0.85);
      }
      if (p.kind === 'star') sparkle(p.color, x, y, p.size * (1.1 - 0.6 * fall), a * 2, alpha);
      else dot(p.color, x, y, p.size * (1.15 - 0.55 * fall), alpha);
      p.px = x;
      p.py = y;
    }
  };

  /** Orbits tightening and spinning up around the door. */
  const orbits = (k: number, alpha: number, squeeze: number) => {
    if (alpha <= 0.004) return;
    const spin = (t / 1000) ** 2.35;
    for (let i = 0; i < 3; i++) {
      const rx = cw * (0.78 + i * 0.17) * squeeze;
      const ry = rx * (0.24 + i * 0.05);
      const tilt = -0.24 + i * 1.05 + spin * (i % 2 ? -0.09 : 0.07);
      const head = spin * (1.5 + i * 0.45) * (i % 2 ? -1 : 1) + i * 2;
      const dir = i % 2 ? -1 : 1;
      const color = COLORS[2 + i];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * 0.2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.stroke();
      const tail = 1.1 + k * 2.4;
      for (let s = 0; s < 12; s++) {
        const a0 = head - dir * tail * (s / 12);
        const a1 = head - dir * tail * ((s + 1) / 12);
        ctx.globalAlpha = alpha * (1 - s / 12);
        ctx.lineWidth = (3.4 + k * 2) * (1 - s / 14);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, Math.min(a0, a1), Math.max(a0, a1));
        ctx.stroke();
      }
      ctx.restore();
      const hx = Math.cos(head) * rx;
      const hy = Math.sin(head) * ry;
      sparkle(color, cx + hx * Math.cos(tilt) - hy * Math.sin(tilt), cy + hx * Math.sin(tilt) + hy * Math.cos(tilt), 30 + k * 26, spin, alpha);
    }
  };

  /** Jagged filaments of energy snapping into the door. */
  const arcs = (k: number) => {
    const count = Math.floor(k * 6);
    for (let i = 0; i < count; i++) {
      if (Math.random() < 0.45) continue;
      const a = rand(0, TAU);
      const from = cw * rand(0.75, 1.35);
      const path = new Path2D();
      for (let s = 0; s <= 9; s++) {
        const q = s / 9;
        const r = lerp(from, cw * 0.22, q);
        const jitter = s === 0 || s === 9 ? 0 : rand(-22, 22) * unit;
        const x = cx + Math.cos(a) * r - Math.sin(a) * jitter;
        const y = cy + Math.sin(a) * r * 0.8 + Math.cos(a) * jitter;
        if (s) path.lineTo(x, y);
        else path.moveTo(x, y);
      }
      ctx.strokeStyle = pick(COLORS);
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 9;
      ctx.stroke(path);
      ctx.strokeStyle = '#fff';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.3;
      ctx.stroke(path);
    }
  };

  /** Light splitting the glass from the inside. */
  const drawCracks = (scale: number, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 30 * unit);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const crack of cracks) {
      const grown = outCubic(span(t, crack.at, crack.at + 420));
      if (grown <= 0) continue;
      const path = new Path2D();
      path.moveTo(0, 0);
      const steps = grown * (crack.points.length - 1);
      for (let s = 1; s < crack.points.length && s - 1 < steps; s++) {
        const q = Math.min(1, steps - (s - 1));
        const [ax, ay] = crack.points[s - 1];
        const [bx, by] = crack.points[s];
        path.lineTo(lerp(ax, bx, q), lerp(ay, by, q));
      }
      const flicker = 0.8 + 0.2 * Math.sin(t / 38 + crack.at);
      ctx.strokeStyle = '#ff9fd8';
      ctx.globalAlpha = 0.35 * flicker;
      ctx.lineWidth = 11 * unit;
      ctx.stroke(path);
      ctx.strokeStyle = '#fff';
      ctx.globalAlpha = flicker;
      ctx.lineWidth = 2.2 * unit;
      ctx.stroke(path);
    }
    ctx.restore();
  };

  const explode = () => {
    inflow.length = 0;
    const count = Math.round(320 * density);
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const kind = i % 5 === 0 ? 'star' : i % 5 < 3 ? 'streak' : 'ember';
      const speed = (kind === 'ember' ? rand(60, 620) : rand(280, 1500)) * clamp(reach / 850, 0.6, 1.3);
      debris.push({
        x: cx + Math.cos(a) * rand(0, cw * 0.2),
        y: cy + Math.sin(a) * rand(0, ch * 0.2),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        age: 0,
        life: kind === 'ember' ? rand(1300, 2140) : rand(600, 1500),
        size: kind === 'star' ? rand(18, 58) : kind === 'streak' ? rand(3, 8) : rand(9, 24),
        spin: rand(-5, 5),
        rot: rand(0, TAU),
        drag: kind === 'ember' ? 1.9 : 3,
        color: Math.random() < 0.12 ? HOT : pick(COLORS),
        kind,
      });
    }
    /* The glass breaks into triangles on a jittered grid. */
    const cols = 5;
    const rows = 4;
    const grid = Array.from({ length: rows + 1 }, (_, j) =>
      Array.from({ length: cols + 1 }, (_, i): [number, number] => [
        -cw / 2 + (cw * i) / cols + (i && i < cols ? rand(-0.35, 0.35) * (cw / cols) : 0),
        -ch / 2 + (ch * j) / rows + (j && j < rows ? rand(-0.35, 0.35) * (ch / rows) : 0),
      ]),
    );
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
        for (const tri of [[a, b, c], [a, c, d]]) {
          const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
          const my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
          const heading = Math.atan2(my, mx) + rand(-0.25, 0.25);
          const speed = rand(420, 1250);
          shards.push({
            points: tri.map(([x, y]) => [x - mx, y - my]),
            x: cx + mx,
            y: cy + my,
            vx: Math.cos(heading) * speed,
            vy: Math.sin(heading) * speed,
            rot: 0,
            spin: rand(-8, 8),
            flip: rand(4, 13),
            life: rand(700, 1300),
          });
        }
      }
    }
  };

  const drawDebris = (dt: number) => {
    const s = dt / 1000;
    for (let i = debris.length - 1; i >= 0; i--) {
      const p = debris[i];
      p.age += dt;
      const q = p.age / p.life;
      if (q >= 1) {
        debris.splice(i, 1);
        continue;
      }
      const keep = Math.exp(-p.drag * s);
      p.vx *= keep;
      p.vy = p.vy * keep + (p.kind === 'ember' ? 70 : 150) * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.spin * s;
      const fade = 1 - q ** 3;
      if (p.kind === 'streak') {
        streak(p.color, p.x - p.vx * 0.075, p.y - p.vy * 0.075, p.x, p.y, p.size, fade);
        dot(p.color, p.x, p.y, p.size * 3, fade);
      } else if (p.kind === 'star') {
        const twinkle = 0.7 + 0.3 * Math.sin(p.age / 60 + p.rot * 3);
        sparkle(p.color, p.x, p.y, p.size * twinkle * (1 - q * 0.55), p.rot * 0.35, fade);
      } else {
        const blink = 0.55 + 0.45 * Math.sin(p.age / 75 + p.spin * 7);
        dot(p.color, p.x, p.y, p.size, fade * blink);
      }
    }
  };

  const drawShards = (dt: number) => {
    const s = dt / 1000;
    const age = t - BOOM_AT;
    for (const p of shards) {
      const q = age / p.life;
      if (q >= 1) continue;
      const keep = Math.exp(-1.5 * s);
      p.vx *= keep;
      p.vy = p.vy * keep + 260 * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.spin * s;
      /* Tumbling: the shard turns edge-on and catches the light. */
      const turn = Math.cos((age / 1000) * p.flip);
      const grow = 1 + q * 0.5;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(grow, grow * turn);
      ctx.beginPath();
      p.points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = '#c9a6ff';
      ctx.globalAlpha = (1 - q) * (0.18 + 0.5 * (1 - Math.abs(turn)) ** 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = (1 - q) * 0.85;
      ctx.stroke();
      ctx.restore();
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

    const charge = span(t, 260, CHARGE_END);
    const collapse = span(t, CHARGE_END, BOOM_AT);

    veil.style.opacity = String(t < BOOM_AT ? 0.82 * span(t, 0, 700) + 0.18 * collapse : 1 - span(t, BOOM_AT + 80, BOOM_AT + 700));

    if (t < BOOM_AT) {
      const alive = 1 - collapse;
      rays(18, reach * (0.25 + 0.65 * charge) * (1 - outCubic(collapse)), 0.035, t / 2600 + charge * charge * 1.4, 0.22 * charge * alive);
      rays(10, reach * 0.5 * charge * alive, 0.018, -t / 1700, 0.3 * charge * alive);
      dot('#c9a6ff', cx, cy, cw * (1.3 + 1.8 * charge) * (1 - 0.7 * collapse), 0.18 + 0.42 * charge);

      if (t > 240 && t < CHARGE_END - 80) {
        owed += (dt / 1000) * (40 + 330 * charge * charge) * density;
        for (; owed >= 1; owed--) spawnInflow(charge);
      }
      drawInflow();

      /* Rings closing in, faster and faster. */
      if (t > nextRing && t < CHARGE_END - 200) {
        rings.push(t);
        nextRing = t + lerp(430, 150, charge);
      }
      for (const born of rings) {
        const q = span(t, born, born + 520);
        if (q < 1) wave(lerp(reach * 0.75, cw * 0.4, q ** 1.7), 26 + 60 * (1 - q), 0.55 * Math.sin(q * Math.PI) * alive);
      }

      orbits(charge, span(t, 380, 900) * (1 - span(t, BOOM_AT - 140, BOOM_AT)), 1 - 0.28 * charge - 0.6 * collapse ** 2);
      arcs(span(t, 1100, CHARGE_END) * alive);

      /* The door: leaves its place, swells, trembles, then folds in on itself. */
      const lift = inOutCubic(span(t, 0, LIFT_MS));
      const from = origin.width / cw;
      const swell = lerp(from, 1, lift) * (1 + 0.1 * charge ** 2) * (1 + 0.025 * charge * Math.sin(t * (0.008 + 0.02 * charge)));
      const scale = swell * (1 - 0.55 * collapse ** 2);
      const tremble = (1 + 11 * charge ** 3) * span(t, LIFT_MS, 900) * (1 - collapse ** 0.4) * unit;
      const dx = lerp(origin.x + origin.width / 2 - cx, 0, lift) + rand(-tremble, tremble);
      const dy = lerp(origin.y + origin.height / 2 - cy, 0, lift) - Math.sin(lift * Math.PI) * 70 + rand(-tremble, tremble);
      const roll = Math.sin(lift * Math.PI) * -0.08 + rand(-tremble, tremble) * 0.002;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${roll}rad) scale(${scale})`;
      card.style.setProperty('--charge', charge.toFixed(3));
      card.style.setProperty('--white', (collapse ** 1.5).toFixed(3));

      drawCracks(scale, dx, dy);

      /* The heart of light that grows until it cannot be held. */
      const pulse = 1 + 0.18 * Math.sin(t / lerp(95, 28, charge));
      dot('#f6d2ff', cx + dx, cy + dy, cw * (0.2 + 0.75 * charge ** 2) * pulse * (1 - 0.45 * collapse), charge * 0.75);
      flare(cw * (1 + 3.2 * charge) * (1 - 0.8 * collapse), 22 * unit * charge, 0, '#a9c2ff', charge * 0.8);
      sparkle('#f6d2ff', cx + dx, cy + dy, cw * (0.3 + 0.6 * charge) * (1 - 0.75 * collapse) * pulse, t / 900 + charge ** 2 * 4, charge * 0.9);
      if (collapse > 0) {
        dot('#ffffff', cx, cy, cw * 0.5 * collapse, collapse);
        flare(W * 1.5 * collapse ** 3, 7, 0, '#ffffff', collapse);
      }
    } else {
      if (!boomed) {
        boomed = true;
        card.style.visibility = 'hidden';
        explode();
        onBoom();
      }
      const age = t - BOOM_AT;
      const q = (ms: number, delay = 0) => span(age, delay, delay + ms);

      /* The flash. */
      const flash = (1 - q(480)) ** 2.2;
      if (flash > 0) {
        ctx.globalAlpha = flash * 0.95;
        ctx.fillStyle = '#f9eaff';
        ctx.fillRect(0, 0, W, H);
      }
      rays(22, reach * 1.5 * outExpo(q(700)), 0.03, 0.2 + age / 2200, 0.5 * (1 - q(1100)) ** 1.5);
      dot('#c9a6ff', cx, cy, reach * 1.3 * outExpo(q(600)), 0.6 * (1 - q(900)) ** 2);

      /* The great four-point star, then its lens flares. */
      const bloom = outExpo(q(800));
      const fadeStar = (1 - q(1000, 80)) ** 1.8;
      nova('#f6d2ff', reach * 1.25 * bloom, q(1200) * 0.35, fadeStar);
      nova('#a9c2ff', reach * 0.7 * bloom, Math.PI / 4 - q(1200) * 0.6, fadeStar * 0.8);
      flare(W * 2.4 * bloom, 34 * (1 - q(900)) + 2, 0, '#a9c2ff', 1 - q(1000));
      flare(H * 1.5 * bloom, 18 * (1 - q(700)) + 1, Math.PI / 2, '#ff9fd8', 1 - q(800));

      for (const [delay, ms, size, thick] of [[0, 900, 1.35, 150], [130, 1100, 1.05, 90], [300, 1300, 0.8, 60]]) {
        const k = q(ms, delay);
        if (k > 0 && k < 1) wave(reach * size * outCubic(k), thick * (0.35 + 0.65 * (1 - k)), (1 - k) ** 1.4);
      }
      /* A second wave lying flat, like the one in the plane of the title's ring. */
      const flat = q(1300, 40);
      if (flat < 1) wave(reach * 1.5 * outCubic(flat), 70, (1 - flat) ** 1.2, 0.22, -0.16);

      drawShards(dt);
      drawDebris(dt);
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
