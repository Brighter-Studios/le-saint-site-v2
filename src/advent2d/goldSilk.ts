/**
 * Day 5's gold: the light of Fortnite's treasure screen, in one fragment shader. Warm gold silk folding slowly
 * about the centre, with out-of-focus gold discs drifting up and fine glitter that twinkles.
 * Used by the day 5 door, its opening and its note. `light` sets how bright it is (the door and the opening at 1,
 * the note darker so its text reads), `bloom` lights the centre up white for the opening's burst.
 */

const VERT = `attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uLight;
uniform float uBloom;
uniform float uSwirl;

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

/* Out-of-focus gold discs on a grid of cells, one per cell at most, drifting up. */
float bokeh(vec2 p, float scale, float t, float seed) {
  p = p * scale + vec2(seed * 7.0, -t * 0.12);
  vec2 cell = floor(p);
  float h = hash(cell + seed);
  if (h < 0.72) return 0.0;
  float r = 0.1 + 0.14 * hash(cell + 11.3 + seed);
  vec2 c = r + vec2(hash(cell + 3.1 + seed), hash(cell + 7.7 + seed)) * (1.0 - 2.0 * r);
  float d = length(fract(p) - c);
  float disc = smoothstep(r, r * 0.8, d);
  float pulse = 0.6 + 0.4 * sin(t * (0.6 + h) + h * 40.0);
  return disc * (0.55 + 0.45 * smoothstep(r * 0.5, r * 0.95, d)) * pulse;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime;
  float rad = length(uv);

  // The silk turns about the centre, a little faster near it.
  float sw = t * 0.04 + uSwirl * 0.8 / (0.5 + rad * 2.0);
  vec2 p = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * uv;

  vec2 q = vec2(fbm(p * 1.4 + vec2(0.0, t * 0.05)), fbm(p * 1.4 + vec2(5.2, 1.3 - t * 0.04)));
  float n = fbm(p * 1.7 + 2.4 * q);

  vec3 deep = vec3(0.5, 0.27, 0.07);
  vec3 mid = vec3(0.96, 0.67, 0.27);
  vec3 hi = vec3(1.0, 0.9, 0.6);
  float body = smoothstep(0.2, 0.75, n);
  vec3 col = mix(deep, mid, body);

  // The folds of the silk: soft bright crests of the warped field.
  float crest = pow(0.5 + 0.5 * sin(n * 22.0 + q.x * 8.0 - t * 0.5), 8.0);
  col += hi * crest * (0.35 + 0.65 * body) * 0.85;
  float sheen = pow(0.5 + 0.5 * sin(n * 7.0 + t * 0.3), 3.0);
  col += vec3(1.0, 0.78, 0.4) * sheen * 0.18;

  float b = bokeh(uv, 3.2, t, 0.0) + 0.7 * bokeh(uv, 5.5, t * 1.3, 4.0);
  col += vec3(1.0, 0.82, 0.45) * b * 0.32;

  // Glitter: a few cells of the drawing light up and fade, on their own beat.
  vec2 g = floor(gl_FragCoord.xy / 2.0);
  float gh = hash(g);
  float tw = sin(t * (1.5 + gh * 3.0) + gh * 60.0);
  col += vec3(1.0, 0.95, 0.8) * step(0.978, gh) * max(0.0, tw) * (0.6 + body);

  col += vec3(1.0, 0.7, 0.3) * exp(-rad * rad * 3.0) * 0.22;
  col *= 0.62 + 0.38 * (1.0 - smoothstep(0.3, 1.1, rad));
  col *= uLight;

  col += vec3(1.0, 0.92, 0.7) * exp(-rad * rad * 6.0) * uBloom * 1.4;
  col += vec3(1.0, 0.75, 0.35) * exp(-rad * 2.2) * uBloom * 0.6;

  col = col / (1.0 + col * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;

export interface GoldOptions {
  /** Brightness: 1 for the door and the opening, lower behind text. */
  light?: number;
  /** How hard the silk turns about the centre. */
  swirl?: number;
  /** Drawing height cap in pixels. */
  maxHeight?: number;
}

export interface Gold {
  setMoving(on: boolean): void;
  set(values: { light?: number; bloom?: number; swirl?: number; speed?: number }): void;
  stop(): void;
}

export function startGold(canvas: HTMLCanvasElement, opts: GoldOptions = {}, onReady?: () => void): Gold {
  const none: Gold = { setMoving() {}, set() {}, stop() {} };
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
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
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const uRes = u('uRes');
  const uTime = u('uTime');
  const uLight = u('uLight');
  const uBloom = u('uBloom');
  const uSwirl = u('uSwirl');

  const v = { light: opts.light ?? 1, bloom: 0, swirl: opts.swirl ?? 1, speed: 1 };
  const maxH = opts.maxHeight ?? 480;
  let t = 20 + Math.random() * 40;
  let ready = false;

  const draw = () => {
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uLight, v.light);
    gl.uniform1f(uBloom, v.bloom);
    gl.uniform1f(uSwirl, v.swirl);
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
    const k = Math.min(Math.min(devicePixelRatio || 1, 2), maxH / h);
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
    t += dt * v.speed;
    if (now - drawn < 24) return;
    drawn = now;
    draw();
  };

  return {
    setMoving(on) {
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
    set(values) {
      Object.assign(v, values);
      if (!raf) draw();
    },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
