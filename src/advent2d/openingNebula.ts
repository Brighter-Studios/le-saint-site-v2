/*
 * The door of day 2 opening into the collection's nebula (dreamSky.ts), with the same options and controls
 * as openingFx.ts. One fragment shader, drawn small and stretched by CSS: the nebula blooms out of the door,
 * its vortex winds tighter and faster, falls into the glowing heart, then blows out past the edges of the screen.
 *
 * Timeline in ms: the door floats up, the nebula blooms and spins up, implodes, then bursts.
 */

import { playOpening, type Rect } from './openingFx';

const LIFT_MS = 550;
const IMPLODE_AT = 1750;
const BOOM_AT = 2300;
const END_AT = 3700;

/** Drawing height in pixels: the picture is all soft light. */
const MAX_H = 480;

const VERT = `attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpin;
uniform float uTwist;
uniform float uZoom;
uniform float uReveal;
uniform float uSquash;
uniform float uHeart;
uniform float uHole;
uniform float uFlash;
uniform float uFade;
uniform vec2 uDoor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 M = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = M * p;
    a *= 0.5;
  }
  return v;
}
float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = M * p;
    a *= 0.5;
  }
  return v;
}
vec3 pal(float t) {
  t = fract(t) * 4.0;
  vec3 col = mix(vec3(1.0, 0.38, 0.78), vec3(0.62, 0.34, 1.0), smoothstep(0.0, 1.0, t));
  col = mix(col, vec3(0.36, 0.46, 1.0), smoothstep(1.0, 2.0, t));
  col = mix(col, vec3(0.85, 0.55, 1.0), smoothstep(2.0, 3.0, t));
  return mix(col, vec3(1.0, 0.38, 0.78), smoothstep(3.0, 4.0, t));
}
mat2 rot(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float r0 = length(uv);
  float t = uTime;

  // Zooming out of the picture pulls the clouds into the heart; zooming in flings them out.
  vec2 c = uv * uZoom;
  float rad = length(c);
  vec2 p = rot(uSpin + uTwist * 1.1 / (0.35 + rad * 1.6)) * c * 0.9;

  vec3 col = vec3(0.06, 0.04, 0.15) * exp(-rad * 1.5);

  // The collection's nebula: clouds folded twice into themselves, glowing from within.
  vec2 q = vec2(fbm(p * 0.9 + vec2(0.0, t * 0.015)), fbm(p * 0.9 + vec2(5.2, 1.3 - t * 0.012)));
  vec2 r = vec2(fbm(p * 1.1 + 2.6 * q + vec2(1.7, 9.2 + t * 0.02)), fbm(p * 1.1 + 2.6 * q + vec2(8.3 - t * 0.016, 2.8)));
  float n = fbm3(p * 1.3 + 2.6 * r);
  float haze = smoothstep(0.15, 0.45, n);
  float dens = smoothstep(0.24, 0.58, n);
  col += pal(r.x * 3.0 + n * 0.8 + rad * 0.6 + t * 0.05) * (haze * 0.3 + pow(dens, 1.4) * 1.0);
  float core = smoothstep(0.46, 0.66, n);
  col += vec3(1.0, 0.88, 0.98) * core * core * 0.6;

  // Far stars, carried round by the vortex.
  vec2 sp = rot(uSpin * 0.7 + uTwist * 0.5 / (0.4 + rad * 2.0)) * c * 13.0;
  vec2 cell = floor(sp);
  float h = hash(cell);
  vec2 off = vec2(hash(cell + 7.1), hash(cell + 3.3)) - 0.5;
  vec2 d = fract(sp) - 0.5 - off * 0.6;
  float tw = 0.55 + 0.45 * sin(t * (2.0 + h * 3.0) + h * 40.0);
  col += vec3(1.0, 0.93, 1.0) * step(0.86, h) * exp(-dot(d, d) * 70.0) * tw;

  // It blooms out of the door, and draws in towards the heart as it falls.
  col *= 1.0 - smoothstep(uReveal - 0.45, uReveal, r0);
  col *= exp(-r0 * r0 * uSquash);

  // Thinner over the door until the fall, so the number stays readable.
  vec2 e = uv / uDoor;
  col *= 1.0 - uHole * 0.8 * exp(-pow(dot(e, e), 2.0));

  // The heart, behind the door.
  col += vec3(0.75, 0.5, 1.0) * exp(-r0 * r0 * 7.0) * uHeart * 0.6;
  col += vec3(1.0, 0.86, 0.98) * exp(-r0 * r0 * 30.0) * uHeart;

  col += vec3(1.0, 0.9, 1.0) * uFlash * (0.55 + 0.45 * exp(-r0 * r0 * 3.0));

  float v = 1.0 - smoothstep(0.5, 1.3, length(vec2(uv.x * 0.8, uv.y * 1.05)));
  col *= 0.45 + 0.55 * v;

  col = col / (1.0 + col * 0.35);
  col = min(pow(col, vec3(0.92)), vec3(1.0));
  // Dark sky stays see-through: the veil and the door show under it.
  float a = min(1.0, max(col.r, max(col.g, col.b)) * 1.3);
  gl_FragColor = vec4(col, a) * uFade;
}`;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const outExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const inOutSine = (k: number) => -(Math.cos(Math.PI * k) - 1) / 2;

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

function program(gl: WebGLRenderingContext) {
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

export function playNebulaOpening(options: Options) {
  const { canvas, card, veil, origin, onBoom, onDone } = options;
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: true });
  const prog = gl && program(gl);
  if (!gl || !prog) {
    // The usual burst draws in 2D, which a canvas already holding WebGL refuses: it gets a fresh one.
    let fallback = canvas;
    if (gl) {
      fallback = canvas.cloneNode() as HTMLCanvasElement;
      canvas.after(fallback);
      canvas.style.display = 'none';
    }
    return playOpening({ ...options, canvas: fallback });
  }

  const W = innerWidth;
  const H = innerHeight;
  const k = Math.min(1, MAX_H / H);
  canvas.width = Math.round(W * k);
  canvas.height = Math.round(H * k);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const set = (name: string, v: number) => gl.uniform1f(u(name), v);

  const cw = card.offsetWidth;
  const cx = W / 2;
  const cy = H / 2;
  const unit = cw / 360;
  gl.uniform2f(u('uRes'), canvas.width, canvas.height);
  // Half the door, in the shader's units (screen heights).
  gl.uniform2f(u('uDoor'), cw / 2 / H, cw / 3.2 / H);

  let t = 0;
  let last = 0;
  let raf = 0;
  let spin = 0;
  let boomed = false;

  const frame = (now: number) => {
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    t += dt;

    const gather = span(t, 100, IMPLODE_AT);
    const implode = t < BOOM_AT ? span(t, IMPLODE_AT, BOOM_AT) : 0;
    const age = t - BOOM_AT;
    const after = (ms: number, delay = 0) => span(age, delay, delay + ms);
    const flung = t < BOOM_AT ? 0 : outExpo(after(1400));
    /* How far it has fallen in: holds at the bottom through the burst, then lets go as the gas flies out. */
    const fall = (t < BOOM_AT ? implode ** 2 : 1) * (1 - flung);

    spin += (dt / 1000) * (0.15 + 0.9 * gather ** 2 + 6 * implode ** 2 + (t < BOOM_AT ? 0 : 3 * (1 - flung)));
    set('uTime', 40 + t / 1000);
    set('uSpin', spin);
    set('uTwist', 1 + 0.6 * gather + 2.5 * fall);
    set('uZoom', (1 + 2.4 * fall) / (1 + 1.6 * flung));
    set('uReveal', lerp(0, 2.1, span(t, 120, 1450) ** 1.2));
    set('uSquash', 6 * fall);
    set('uHole', t < BOOM_AT ? 1 - implode : 0);
    set('uHeart', t < BOOM_AT ? 0.25 * gather + 1.5 * implode ** 2 : 1.75 * (1 - after(600)) ** 2);
    set('uFlash', t < BOOM_AT ? 0 : 0.9 * (1 - after(550)) ** 2.2);
    set('uFade', t < BOOM_AT ? 1 : (1 - after(1100, 250)) ** 1.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    veil.style.opacity = String(t < BOOM_AT ? 0.9 * span(t, 0, 500) : 0.9 * (1 - span(age, 200, 1100)));

    if (t < BOOM_AT) {
      /* The door: floats up to the middle, sways, then is pulled into the heart and turns to light. */
      const lift = inOutSine(span(t, 0, LIFT_MS));
      const from = origin.width / cw;
      const sway = span(t, LIFT_MS * 0.6, LIFT_MS + 400) * (1 - implode);
      const scale = lerp(from, 1, lift) * (1 + 0.06 * gather) * (1 - 0.35 * implode ** 2);
      const dx = lerp(origin.x + origin.width / 2 - cx, 0, lift);
      const dy = lerp(origin.y + origin.height / 2 - cy, 0, lift) - Math.sin(lift * Math.PI) * 40 + Math.sin(t / 420) * 6 * unit * sway;
      const roll = Math.sin(t / 650) * 0.03 * sway + implode ** 2 * 0.25;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${roll}rad) scale(${scale})`;
      card.style.opacity = String(1 - span(t, BOOM_AT - 160, BOOM_AT));
      card.style.setProperty('--charge', Math.max(gather, implode).toFixed(3));
      card.style.setProperty('--white', (implode ** 1.3).toFixed(3));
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
    // The context is kept: React's strict mode starts the opening twice on the same canvas.
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}
