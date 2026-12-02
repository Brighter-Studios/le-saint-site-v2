import { rng } from '../scene/rand';

/**
 * The collection's dream sky, one fragment shader: a nebula of rose, violet and periwinkle that turns slowly
 * about the plinths like a galaxy, folding into itself, with pearl hearts and bright seams.
 * The stars are painted apart, at the screen's full resolution: see paintStars.
 * Drawn small (the picture is all soft light) and stretched by CSS, at most ~40 frames a second.
 */

const VERT = `attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPtr;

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

/* Brighter's light, saturated: rose, violet, periwinkle, orchid, and back. */
vec3 pal(float t) {
  t = fract(t) * 4.0;
  vec3 col = mix(vec3(1.0, 0.38, 0.78), vec3(0.62, 0.34, 1.0), smoothstep(0.0, 1.0, t));
  col = mix(col, vec3(0.36, 0.46, 1.0), smoothstep(1.0, 2.0, t));
  col = mix(col, vec3(0.85, 0.55, 1.0), smoothstep(2.0, 3.0, t));
  return mix(col, vec3(1.0, 0.38, 0.78), smoothstep(3.0, 4.0, t));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime;

  // The whole sky turns about a point just below the centre, faster near it: a slow vortex of light.
  vec2 c = uv + vec2(0.0, 0.06) + uPtr * 0.025;
  float rad = length(c);
  float sw = t * 0.03 + 1.1 / (0.35 + rad * 1.6);
  vec2 p = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * c * 0.9;

  vec3 col = vec3(0.015, 0.01, 0.045) + vec3(0.06, 0.04, 0.15) * exp(-rad * 1.5);

  // The nebula: clouds folded twice into themselves, glowing from within.
  vec2 q = vec2(fbm(p * 0.9 + vec2(0.0, t * 0.015)), fbm(p * 0.9 + vec2(5.2, 1.3 - t * 0.012)));
  vec2 r = vec2(fbm(p * 1.1 + 2.6 * q + vec2(1.7, 9.2 + t * 0.02)), fbm(p * 1.1 + 2.6 * q + vec2(8.3 - t * 0.016, 2.8)));
  float n = fbm3(p * 1.3 + 2.6 * r);
  float haze = smoothstep(0.15, 0.45, n);
  float dens = smoothstep(0.24, 0.58, n);
  col += pal(r.x * 3.0 + n * 0.8 + rad * 0.6 + t * 0.01) * (haze * 0.22 + pow(dens, 1.4) * 0.8);
  float core = smoothstep(0.46, 0.66, n);
  col += vec3(1.0, 0.88, 0.98) * core * core * 0.5;
  float fn = (n - 0.38) * 22.0;
  col += pal(r.y + 0.35) * exp(-fn * fn) * smoothstep(0.3, 0.8, length(r)) * 0.25;

  // The eye of the vortex glows where the pieces stand, and dims right behind them so they read.
  col += vec3(0.75, 0.5, 1.0) * exp(-rad * rad * 9.0) * 0.25;
  vec2 e = vec2(uv.x / 0.42, (uv.y + 0.08) / 0.2);
  col *= 1.0 - 0.45 * exp(-dot(e, e));

  float v = 1.0 - smoothstep(0.4, 1.2, length(vec2(uv.x * 0.8, uv.y * 1.05)));
  col *= 0.35 + 0.65 * v;

  col = col / (1.0 + col * 0.35);
  col = pow(col, vec3(0.92));
  col += (hash(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * (1.5 / 255.0);
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * Stars at the screen's full resolution, painted once per size: fine points of several tints, and a few bright
 * ones with a soft glow and the thin four-point spikes of the Brighter sparkle. Each call with a different seed
 * paints a different sky, so two layers can twinkle against each other.
 */
export function paintStars(canvas: HTMLCanvasElement, seed: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const tints = ['255,255,255', '240,228,255', '255,222,244', '214,224,255'];
  const paint = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const r = rng(seed);
    const count = Math.round((w * h) / 1500);
    for (let i = 0; i < count; i++) {
      const x = r() * w;
      const y = r() * h;
      const tint = tints[Math.floor(r() * tints.length)];
      const k = r();
      if (k < 0.03) {
        // A bright star: glow, core, spikes.
        const size = 1.1 + r() * 1.3;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 6);
        glow.addColorStop(0, `rgba(${tint},0.55)`);
        glow.addColorStop(0.25, `rgba(${tint},0.14)`);
        glow.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - size * 6, y - size * 6, size * 12, size * 12);
        const L = size * (5 + r() * 6);
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ]) {
          const g = ctx.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L);
          g.addColorStop(0, `rgba(${tint},0)`);
          g.addColorStop(0.5, `rgba(${tint},0.75)`);
          g.addColorStop(1, `rgba(${tint},0)`);
          ctx.fillStyle = g;
          if (dx) ctx.fillRect(x - L, y - 0.35, L * 2, 0.7);
          else ctx.fillRect(x - 0.35, y - L * 0.75, 0.7, L * 1.5);
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // A fine point, most of them faint.
        const size = 0.35 + Math.pow(r(), 2.4) * 1.15;
        ctx.globalAlpha = 0.3 + Math.pow(r(), 1.3) * 0.7;
        ctx.fillStyle = `rgb(${tint})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  };
  let last = '';
  const ro = new ResizeObserver(() => {
    const key = `${canvas.clientWidth}x${canvas.clientHeight}@${devicePixelRatio}`;
    if (key === last) return;
    last = key;
    paint();
  });
  ro.observe(canvas);
  return () => ro.disconnect();
}

/** Drawing height in pixels, whatever the screen: the picture has no sharp detail to lose. */
const MAX_H = 600;

export function startDream(canvas: HTMLCanvasElement, onReady?: () => void) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
  const none = { setMoving() {}, setPointer() {}, stop() {} };
  if (!gl) return none;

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
  if (!vs || !fs) return none;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return none;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uPtr = gl.getUniformLocation(prog, 'uPtr');

  // Starts well into the dream, so the first frame is already folded.
  let t = 60;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let ready = false;

  const draw = () => {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uPtr, ptr.x, ptr.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!ready) {
      ready = true;
      onReady?.();
    }
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const k = Math.min(1, MAX_H / h);
    const nw = Math.round(w * k);
    const nh = Math.round(h * k);
    if (nw === canvas.width && nh === canvas.height) return;
    canvas.width = nw;
    canvas.height = nh;
    gl.viewport(0, 0, nw, nh);
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let raf = 0;
  let last = 0;
  let drawn = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    t += dt;
    ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 2);
    ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 2);
    if (now - drawn < 24) return;
    drawn = now;
    draw();
  };

  return {
    setMoving(on: boolean) {
      if (on === raf > 0) return;
      if (on) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        draw();
      }
    },
    setPointer(x: number, y: number) {
      // Screen y grows downward; the shader's grows upward.
      ptr.tx = x;
      ptr.ty = -y;
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
