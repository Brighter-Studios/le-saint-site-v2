/*
 * The printed part of the map, painted once into pixels: paper, sea depths, shaded relief, forests and the
 * political tints. Everything sharp (coasts, borders, labels) stays vector, on top.
 */
import { CLEARINGS, COASTS, H, NEIGHBOURS, NORTH_EXTENSION, REGIONS, W, type P } from './mapData';

/** Raster pixels per board unit. */
export const RELIEF_SCALE = 0.75;

function ihash(x: number, y: number, seed: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const GRAD = new Float32Array(512).map((_, i) => (i % 2 ? Math.sin : Math.cos)((Math.floor(i / 2) / 256) * Math.PI * 2 + 0.37));

function vnoise(x: number, y: number, seed: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  // Gradient noise: value noise shows its grid as square bumps once it is lit.
  const ha = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  const g = (h: number, dx: number, dy: number) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const k = ((h ^ (h >>> 16)) & 255) * 2;
    return GRAD[k] * dx + GRAD[k + 1] * dy;
  };
  const a = g(ha, fx, fy);
  const b = g(ha + 374761393, fx - 1, fy);
  const c = g(ha + 668265263, fx, fy - 1);
  const d = g(ha + 374761393 + 668265263, fx - 1, fy - 1);
  return 0.5 + (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 0.9;
}

function fbm(x: number, y: number, oct: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(x, y, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 11.7;
    y = y * 2.03 - 5.3;
  }
  return sum / norm;
}

function ridged(x: number, y: number, oct: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(vnoise(x, y, seed + i * 31) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.1 + 3.1;
    y = y * 2.1 + 7.7;
  }
  return sum / norm;
}

/** Fills polygons (board units) into a pixel grid, even-odd, one row at a time. */
function fill(grid: Uint8Array | Int8Array, w: number, h: number, s: number, polys: P[][], value: number) {
  const xs: number[] = [];
  for (const poly of polys) {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [, y] of poly) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    for (let j = Math.max(0, Math.floor(y0 * s)); j < Math.min(h, Math.ceil(y1 * s)); j++) {
      const y = (j + 0.5) / s;
      xs.length = 0;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil(xs[k] * s - 0.5));
        const i1 = Math.min(w - 1, Math.floor(xs[k + 1] * s - 0.5));
        for (let i = i0; i <= i1; i++) grid[j * w + i] = grid[j * w + i] === value ? 0 : value;
      }
    }
  }
}

/** Exact squared Euclidean distance to the nearest cell where `isSeed` holds (Felzenszwalb & Huttenlocher). */
function edt(w: number, h: number, isSeed: (i: number) => boolean) {
  const INF = 1e20;
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = isSeed(i) ? 0 : INF;
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (len: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let sx = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (sx <= z[k]) {
        k--;
        sx = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = sx;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    pass(h);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    pass(w);
    for (let x = 0; x < w; x++) g[y * w + x] = d[x];
  }
  return g;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Elevation tints, low to high. */
const HYPSO: [number, [number, number, number]][] = [
  [0, [226, 229, 200]],
  [0.25, [233, 229, 196]],
  [0.5, [230, 216, 176]],
  [0.8, [216, 194, 154]],
  [1.15, [196, 170, 136]],
];
const hypso = (h: number) => {
  for (let i = 1; i < HYPSO.length; i++) {
    if (h <= HYPSO[i][0] || i === HYPSO.length - 1) {
      const [a, ca] = HYPSO[i - 1];
      const [b, cb] = HYPSO[i];
      const t = Math.min(1, Math.max(0, (h - a) / (b - a)));
      return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t];
    }
  }
  return HYPSO[0][1];
};

/** Sea depth bands, from the shore out. */
const DEPTHS: [number, [number, number, number]][] = [
  [0, [212, 228, 226]],
  [26, [198, 219, 222]],
  [70, [184, 209, 218]],
  [150, [170, 198, 212]],
];

export interface Relief {
  w: number;
  h: number;
  sea: Uint8ClampedArray<ArrayBuffer>;
  land: Uint8ClampedArray<ArrayBuffer>;
}

export function paintRelief(s = RELIEF_SCALE): Relief {
  const w = Math.round(W * s);
  const h = Math.round(H * s);
  const n = w * h;
  const land = new Uint8Array(n);
  fill(land, w, h, s, COASTS, 1);
  const region = new Int8Array(n).fill(0);
  REGIONS.forEach((r, i) => {
    const one = new Int8Array(n);
    fill(one, w, h, s, [r.pts], 1);
    for (let k = 0; k < n; k++) if (one[k]) region[k] = i + 1;
  });

  const tints = REGIONS.map(({ id, tint }) => {
    const strength = NEIGHBOURS.some((r) => r.id === id) ? 0.72 : 0.42;
    return tint.map((c) => 1 - strength * (1 - c / 255));
  });
  const SNOW = REGIONS.findIndex((r) => r.id === 'faster') + 1;
  const BALLS = REGIONS.findIndex((r) => r.id === 'balls') + 1;
  const BRIGHTER = REGIONS.findIndex((r) => r.id === 'brighter') + 1;
  const toSea = edt(w, h, (i) => !land[i]);
  const toLand = edt(w, h, (i) => land[i] === 1);

  const height = new Float32Array(n);
  const forest = new Float32Array(n);
  for (let j = 0; j < h; j++) {
    const by = (j + 0.5) / s;
    const terrainY = by - NORTH_EXTENSION;
    for (let i = 0; i < w; i++) {
      const bx = (i + 0.5) / s;
      const k = j * w + i;
      const inland = Math.sqrt(toSea[k]) / s;
      const coast = smoothstep(0, 50, inland);
      // The Ardennes rise in the north; the south is lowland.
      const north = Math.exp(-(((terrainY - 250) / 200) ** 2));
      const hills = fbm(bx / 230, terrainY / 230, 4, 1);
      const ridge = north > 0.002 ? ridged(bx / 170 + 40, terrainY / 170, 4, 2) : 0;
      height[k] = smoothstep(0, 160, inland) * 0.25 + (hills - 0.3) * 0.6 * coast + north * ridge * 0.75 * smoothstep(0, 70, inland);
      if (region[k] === BALLS) {
        const coastalHills = (1 - smoothstep(35, 115, inland)) * smoothstep(2, 18, inland);
        height[k] += coastalHills * ridged(bx / 55, by / 55, 3, 43) * 0.55;
      }

      let clear = 1;
      for (const [cx, cy, r] of CLEARINGS) clear = Math.min(clear, smoothstep(r * 0.8, r * 1.3, Math.hypot(bx - cx, by - cy)));
      const f = fbm(bx / 110 + 50, terrainY / 110, 3, 7) + north * 0.08;
      forest[k] = smoothstep(0.55, 0.6, f) * smoothstep(6, 18, inland) * clear;
      if (region[k] === BALLS) forest[k] = (0.78 + 0.22 * fbm(bx / 35, by / 35, 3, 21)) * clear * smoothstep(45, 115, inland);
      if (region[k] === BRIGHTER) forest[k] = smoothstep(0.38, 0.56, fbm(bx / 100 + 14, by / 100, 4, 83)) * clear * smoothstep(8, 30, inland);
    }
  }

  // Light from the north-west, as maps have it.
  const L = [-0.55, -0.6, 0.58];
  const ll = Math.hypot(L[0], L[1], L[2]);
  const lx = L[0] / ll;
  const ly = L[1] / ll;
  const lz = L[2] / ll;
  const zf = 34 * s;

  const seaPx = new Uint8ClampedArray(n * 4);
  const landPx = new Uint8ClampedArray(n * 4);
  for (let j = 0; j < h; j++) {
    const by = (j + 0.5) / s;
    for (let i = 0; i < w; i++) {
      const bx = (i + 0.5) / s;
      const k = j * w + i;
      const paper = 1 + (ihash(i, j, 3) - 0.5) * 0.045 + (fbm(bx / 380, by / 380, 2, 9) - 0.5) * 0.07;

      // Sea: stepped depth tints with soft edges.
      const off = Math.sqrt(toLand[k]) / s;
      let c = DEPTHS[0][1];
      for (let b = 1; b < DEPTHS.length; b++) {
        const t = smoothstep(DEPTHS[b][0] - 2, DEPTHS[b][0] + 2, off);
        if (t <= 0) break;
        const p = DEPTHS[b][1];
        c = [c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t, c[2] + (p[2] - c[2]) * t];
      }
      seaPx[k * 4] = c[0] * paper;
      seaPx[k * 4 + 1] = c[1] * paper;
      seaPx[k * 4 + 2] = c[2] * paper;
      seaPx[k * 4 + 3] = 255;

      // Land: elevation tint, hillshade, forest, then the political tint.
      const hl = height[j * w + Math.max(0, i - 1)];
      const hr = height[j * w + Math.min(w - 1, i + 1)];
      const hu = height[Math.max(0, j - 1) * w + i];
      const hd = height[Math.min(h - 1, j + 1) * w + i];
      const gx = (hr - hl) * zf;
      const gy = (hd - hu) * zf;
      const nl = Math.hypot(gx, gy, 1);
      const lambert = Math.max(0, (-gx * lx - gy * ly + lz) / nl);
      const shade = Math.min(1.1, Math.max(0.74, 1 + (lambert - lz) * 0.95));

      const e = hypso(height[k]);
      let r = e[0];
      let g = e[1];
      let b = e[2];
      const fo = forest[k] * 0.8;
      if (fo > 0) {
        const dot = 0.92 + ihash(i, j, 5) * 0.1;
        r *= 1 - fo * (1 - (196 / 255) * dot);
        g *= 1 - fo * (1 - (212 / 255) * dot);
        b *= 1 - fo * (1 - (170 / 255) * dot);
      }
      const reg = region[k];
      if (reg === BRIGHTER) {
        const biome = fbm(bx / 115 + 32, by / 115, 3, 94);
        const meadow = smoothstep(0.38, 0.58, biome) * (1 - forest[k]);
        r = r * (1 - meadow * 0.55) + 188 * meadow * 0.55;
        g = g * (1 - meadow * 0.55) + 180 * meadow * 0.55;
        b = b * (1 - meadow * 0.55) + 216 * meadow * 0.55;
        const wetland = (1 - smoothstep(0.34, 0.46, biome)) * (1 - forest[k]) * 0.65;
        r = r * (1 - wetland) + 145 * wetland;
        g = g * (1 - wetland) + 193 * wetland;
        b = b * (1 - wetland) + 190 * wetland;
        const canopy = forest[k] * (0.72 + 0.2 * fbm(bx / 20, by / 20, 3, 103));
        r = r * (1 - canopy) + 68 * canopy;
        g = g * (1 - canopy) + 118 * canopy;
        b = b * (1 - canopy) + 166 * canopy;
      }
      if (reg === BALLS) {
        const canopy = forest[k] * (0.72 + 0.28 * fbm(bx / 18, by / 18, 3, 32));
        r = r * (1 - canopy) + 77 * canopy;
        g = g * (1 - canopy) + 112 * canopy;
        b = b * (1 - canopy) + 70 * canopy;
        const inland = Math.sqrt(toSea[k]) / s;
        const beach = (1 - smoothstep(3, 14, inland)) * smoothstep(0.35, 0.55, fbm(bx / 85, by / 85, 3, 61));
        r = r * (1 - beach) + 223 * beach;
        g = g * (1 - beach) + 207 * beach;
        b = b * (1 - beach) + 166 * beach;
      }
      if (reg && reg === SNOW) {
        // Faster lies under snow: white where the light hits, blue in the shadows, broken by a few dark patches.
        const lit = smoothstep(0.7, 1.08, shade);
        const cover = smoothstep(0.32, 0.46, fbm(bx / 70 + 9, by / 70, 3, 13) + height[k] * 0.35 + 0.08);
        const sr = 158 + (252 - 158) * lit;
        const sg = 176 + (252 - 176) * lit;
        const sb = 208 + (255 - 208) * lit;
        const pine = forest[k] * 0.55;
        const tr = sr * (1 - pine) + 92 * pine;
        const tg = sg * (1 - pine) + 110 * pine;
        const tb = sb * (1 - pine) + 116 * pine;
        const bare = 1 - cover;
        landPx[k * 4] = (tr * cover + r * shade * 0.92 * bare) * paper;
        landPx[k * 4 + 1] = (tg * cover + g * shade * 0.94 * bare) * paper;
        landPx[k * 4 + 2] = (tb * cover + b * shade * bare) * paper;
        landPx[k * 4 + 3] = 255;
        continue;
      }
      if (reg) {
        const [tr, tg, tb] = tints[reg - 1];
        r *= tr;
        g *= tg;
        b *= tb;
      }
      const m = shade * paper;
      landPx[k * 4] = r * m;
      landPx[k * 4 + 1] = g * m;
      landPx[k * 4 + 2] = b * m;
      landPx[k * 4 + 3] = 255;
    }
  }
  return { w, h, sea: seaPx, land: landPx };
}

let cached: Promise<{ sea: string; land: string }> | null = null;

/** Paints the relief once per visit and hands back two image URLs. */
export function reliefImages(): Promise<{ sea: string; land: string }> {
  cached ??= new Promise((resolve) => {
    // Let the map open first: the painting takes a moment.
    setTimeout(() => {
      const r = paintRelief();
      const url = (px: Uint8ClampedArray<ArrayBuffer>) => {
        const c = document.createElement('canvas');
        c.width = r.w;
        c.height = r.h;
        c.getContext('2d')!.putImageData(new ImageData(px, r.w, r.h), 0, 0);
        return new Promise<string>((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/png'));
      };
      Promise.all([url(r.sea), url(r.land)]).then(([sea, landUrl]) => resolve({ sea, land: landUrl }));
    }, 60);
  });
  return cached;
}
