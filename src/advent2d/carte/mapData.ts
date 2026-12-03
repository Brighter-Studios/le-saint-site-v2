/*
 * The geography of Charleville mézière: coasts, borders, rivers, roads and places, in board units.
 * Shared by the vector map (secretMap.tsx) and the shaded relief painted under it (mapRelief.ts).
 */
export type P = [number, number];

/** The board, frame included. Shapes are written at a smaller scale and placed with `at`. */
export const W = 1560;
export const H = 1060;
export const FRAME = 22;
const K = 2.857;
export const at = (x: number, y: number): P => [x * K + 150, y * K + 70];

/** Made-up but plausible coordinates: Charleville sits at the middle of the board. */
export const LAT_TOP = 49.854;
export const LAT_SPAN = 0.1686;
export const LON_LEFT = 4.588;
export const LON_SPAN = 0.264;
export const latAt = (y: number) => LAT_TOP - (y / H) * LAT_SPAN;
export const lonAt = (x: number) => LON_LEFT + (x / W) * LON_SPAN;
export const yOfLat = (lat: number) => ((LAT_TOP - lat) / LAT_SPAN) * H;
export const xOfLon = (lon: number) => ((lon - LON_LEFT) / LON_SPAN) * W;
export const dms = (d: number) => `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′`;

export const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Seeded so the decorations land in the same place on every visit. */
export const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

/**
 * Midpoint displacement between a and b. The edge is always walked from the same end, so two regions that share
 * it get the very same border.
 */
function split(a: P, b: P, rough: number, min: number): P[] {
  const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
  const [p, q] = flip ? [b, a] : [a, b];
  const out: P[] = [];
  const rec = (u: P, v: P, depth: number) => {
    const dx = v[0] - u[0];
    const dy = v[1] - u[1];
    if (Math.hypot(dx, dy) < min || depth > 8) return;
    const r = hash(Math.round(u[0] * 7.3 + v[0] * 1.7), Math.round(u[1] * 5.1 + v[1] * 2.9)) - 0.5;
    const m: P = [(u[0] + v[0]) / 2 - dy * r * rough, (u[1] + v[1]) / 2 + dx * r * rough];
    rec(u, m, depth + 1);
    out.push(m);
    rec(m, v, depth + 1);
  };
  rec(p, q, 0);
  return flip ? out.reverse() : out;
}

export function roughen(pts: P[], rough: number, min = 3, closed = true): P[] {
  const out: P[] = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push(a, ...split(a, b, rough, min));
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

export const toD = (pts: P[], closed = true) => `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}${closed ? 'Z' : ''}`;

/** A smooth curve through the points (Catmull-Rom), sampled every few units. */
export function smooth(pts: P[], step = 4): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const ring = (cx: number, cy: number, rx: number, ry = rx, n = 12): P[] =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

/* ---------- land and sea ---------- */

const COAST_SMALL: P[] = [
  [14, 36], [24, 22], [40, 26], [50, 16], [66, 22], [78, 10], [90, 16], [106, 12], [118, 20], [128, 8], [146, 16], [160, 4], [176, 12],
  [190, 6], [206, 14], [226, 2], [240, 10], [258, 12], [270, 0], [284, 6], [300, 14], [318, 4], [336, 8], [350, 18], [366, 14], [380, 26],
  [396, 22], [412, 36], [420, 48], [404, 56], [392, 64], [396, 80], [408, 88], [400, 104], [390, 118], [398, 140], [394, 160], [384, 176],
  [370, 184], [360, 198], [354, 214], [348, 232], [336, 244], [318, 248], [304, 256], [288, 262], [270, 256], [256, 262], [244, 268],
  [234, 258], [224, 250], [214, 252], [206, 262], [192, 266], [176, 262], [162, 270], [146, 272], [134, 280], [118, 272], [100, 276],
  [84, 282], [70, 276], [52, 278], [36, 272], [24, 262], [16, 246], [22, 232], [10, 218], [14, 200], [6, 184], [16, 168], [30, 156],
  [40, 140], [36, 128], [24, 118], [12, 104], [16, 88], [6, 74], [10, 58], [4, 46],
];

export const VIPE_AT = at(440, 230);

/** Every coastline: the mainland, Vipe's island and a few nameless islets. */
export const COASTS: P[][] = [
  roughen(COAST_SMALL.map(([x, y]) => at(x, y)), 0.5, 1.8),
  roughen(ring(VIPE_AT[0], VIPE_AT[1], 44, 36, 11), 0.4, 2.5),
  ...[
    [414, 100, 11, 8],
    [424, 110, 6, 5],
    [-8, 120, 10, 7],
    [60, 0, 8, 5],
    [262, 300, 12, 8],
    [278, 304, 6, 4],
  ].map(([x, y, rx, ry]) => roughen(ring(...at(x, y), rx, ry, 8), 0.45, 2)),
];
export const COAST_D = COASTS.map((c) => toD(c)).join('');

/* ---------- the powers ---------- */

export interface Region {
  id: string;
  name: string;
  /** Print tint, multiplied into the land. */
  tint: [number, number, number];
  /** The darker ink of its border band and its name. */
  ink: string;
  pts: P[];
}

/** Coast vertices are pushed out to sea, so the land is cut by the coastline and not by the region's own edge. */
const OUT: Record<string, P> = {
  '25,25': [-26, -26],
  '120,22': [0, -38],
  '230,18': [0, -38],
  '345,15': [0, -38],
  '385,40': [40, -26],
  '390,170': [38, 0],
  '350,200': [30, 22],
  '340,240': [22, 30],
  '250,262': [0, 38],
  '160,262': [0, 38],
  '30,268': [-26, 28],
  '20,180': [-38, 0],
  '18,75': [-38, 0],
};
const push = ([x, y]: P): P => {
  const d = OUT[`${x},${y}`];
  return d ? [x + d[0], y + d[1]] : [x, y];
};

const REGION_SRC: (Omit<Region, 'pts'> & { pts: P[] })[] = [
  { id: 'g4', name: 'Groupe de pote nº4', tint: [176, 222, 212], ink: '#2c7d72', pts: [[25, 25], [120, 22], [115, 80], [60, 90], [18, 75]] },
  { id: 'leo', name: 'Leo kingdom', tint: [224, 210, 182], ink: '#86693f', pts: [[120, 22], [230, 18], [235, 85], [160, 95], [115, 80]] },
  { id: 'brighter', name: 'Brighter', tint: [204, 190, 238], ink: '#5d48a8', pts: [[18, 75], [60, 90], [115, 80], [160, 95], [150, 175], [110, 190], [20, 180]] },
  { id: 'balls', name: 'BALLS', tint: [240, 190, 208], ink: '#a63f6c', pts: [[20, 180], [110, 190], [150, 175], [150, 200], [160, 262], [30, 268]] },
  { id: 'ajax', name: 'Ajax', tint: [190, 220, 166], ink: '#3d7d3c', pts: [[160, 95], [235, 85], [230, 195], [150, 200], [150, 175]] },
  { id: 'faster', name: 'Faster', tint: [236, 160, 150], ink: '#a3241c', pts: [[230, 18], [345, 15], [385, 40], [390, 170], [350, 200], [300, 195], [230, 195], [235, 85]] },
  { id: 'south', name: 'Terres brûlées', tint: [214, 198, 176], ink: '#7a5f45', pts: [[230, 195], [300, 195], [350, 200], [340, 240], [250, 262], [160, 262], [150, 200]] },
];

export const REGIONS: Region[] = [
  ...REGION_SRC.map((r) => ({ ...r, pts: roughen(r.pts.map(push).map(([x, y]) => at(x, y)), 0.28, 4) })),
  { id: 'vipe', name: 'Vipe', tint: [246, 220, 150], ink: '#9a7514', pts: ring(VIPE_AT[0], VIPE_AT[1], 70, 62, 16) },
];

/** Land borders, each drawn once, whichever two regions share it. */
export const BORDERS: { d: string; disputed: boolean }[] = (() => {
  const seen = new Map<string, { a: P; b: P; ids: string[] }>();
  for (const r of REGION_SRC) {
    r.pts.forEach((a, i) => {
      const b = r.pts[(i + 1) % r.pts.length];
      const key = [a.join(','), b.join(',')].sort().join('|');
      const e = seen.get(key);
      if (e) e.ids.push(r.id);
      else seen.set(key, { a, b, ids: [r.id] });
    });
  }
  return [...seen.values()]
    .filter((e) => e.ids.length === 2)
    .map((e) => {
      const a = at(...push(e.a));
      const b = at(...push(e.b));
      return { d: toD([a, ...split(a, b, 0.28, 4), b], false), disputed: e.ids.includes('faster') };
    });
})();

/* ---------- water ---------- */

/** A river as a filled ribbon, thin at the spring and wide at the mouth. */
function ribbon(small: P[], w0: number, w1: number, board = false): string {
  const pts = smooth(roughen(small.map(([x, y]) => (board ? [x, y] : at(x, y))) as P[], 0.18, 6, false), 3);
  const left: P[] = [];
  const right: P[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * (i / (pts.length - 1)) ** 1.4) / 2;
    left.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
    right.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  });
  return toD([...left, ...right.reverse()]);
}

export const LAKE = roughen(ring(...at(128, 243), 30, 14, 10), 0.35, 3);
export const LAKE_D = toD(LAKE);

export const RIVERS = [
  ribbon([[148, 46], [140, 62], [152, 78], [146, 96], [160, 108], [154, 124], [166, 138], [160, 154], [172, 168], [166, 186], [182, 200], [196, 214], [204, 232], [214, 246], [218, 258], [216, 270]], 0.8, 5.2),
  ribbon([[132, 249], [138, 256], [132, 264], [138, 274], [134, 284]], 1.2, 2.6),
  ribbon([[324, 112], [336, 126], [348, 140], [362, 152], [374, 166], [384, 178], [392, 186]], 1, 3.4),
  ribbon([[96, 60], [92, 74], [102, 88], [98, 104], [106, 118], [100, 128], [80, 130], [58, 128], [40, 126], [26, 124]], 0.6, 3),
];
/** Where the Meuse is named. */
export const MEUSE_LABEL = toD(smooth([at(166, 150), at(170, 166), at(168, 186)].map((p) => [p[0] - 14, p[1]] as P)), false);

/* ---------- roads ---------- */

const road = (small: P[]) => toD(smooth(roughen(small.map(([x, y]) => at(x, y)), 0.12, 10, false), 4), false);

export const ROADS = {
  main: [
    road([[82, 135], [76, 110], [72, 80], [66, 50]]),
    road([[82, 135], [88, 168], [86, 198], [92, 224]]),
    road([[82, 135], [118, 136], [160, 142], [192, 142]]),
    road([[192, 142], [228, 132], [262, 120], [292, 112]]),
    road([[82, 135], [60, 130], [38, 125]]),
  ],
  military: [road([[292, 112], [314, 86], [340, 58]])],
  tracks: [
    road([[192, 142], [212, 178], [238, 204], [250, 214]]),
    road([[176, 50], [150, 64], [120, 70], [92, 62], [66, 50]]),
    road([[292, 112], [306, 168], [320, 222]]),
    road([[306, 170], [296, 206], [284, 241]]),
    road([[192, 142], [190, 104], [176, 50]]),
  ],
};
export const CHECKPOINT = at(232, 130);
export const PORT = at(36, 125);

/* ---------- places ---------- */

export type Kind = 'kingdom' | 'capital' | 'camp' | 'restricted' | 'bunker' | 'crater' | 'ruins' | 'village' | 'manor' | 'town';
export interface Pin {
  n: number;
  name: string;
  /** Status, as the gazetteer gives it. */
  tag: string;
  /** Small italic line under the name. */
  note: string;
  kind: Kind;
  pos: P;
  /** Label offset from the symbol, and its anchor. */
  label: [number, number, 'start' | 'middle' | 'end'];
  size: number;
  hostile?: boolean;
  region: string;
  desc: string;
}

export const PINS: Pin[] = [
  { n: 1, name: 'Brighter Builds', tag: 'Capitale', note: '', kind: 'capital', pos: at(82, 135), label: [0, -18, 'middle'], size: 27, region: 'brighter', desc: 'Une ville simple, pleine de magie.' },
  { n: 2, name: 'Faster Community', tag: 'Hostile', note: '', kind: 'capital', pos: at(292, 112), label: [0, -18, 'middle'], size: 27, hostile: true, region: 'faster', desc: 'Mégalopole dystopique. Bien rouge, bien méchante, totalitaire.' },
  { n: 3, name: 'Slower', tag: 'Hostile · classifié', note: 'zone interdite', kind: 'restricted', pos: at(340, 58), label: [-14, 5, 'end'], size: 21, hostile: true, region: 'faster', desc: 'Le repaire secret des hauts gradés de Faster.' },
  { n: 4, name: 'Ajax Builds', tag: 'Survivants', note: 'camp de survivants', kind: 'camp', pos: at(192, 142), label: [14, 5, 'start'], size: 22, region: 'ajax', desc: 'Camp de survivants coincé entre Brighter et Faster. Ils survivent à Faster.' },
  { n: 5, name: 'Débiles Esports', tag: 'Double jeu', note: 'bunker', kind: 'bunker', pos: at(250, 214), label: [14, 5, 'start'], size: 20, region: 'south', desc: 'Bunker secret. Des hauts gradés de Faster y cachent des réfugiés de Brighter et font des affaires, en conflit avec Faster.' },
  { n: 6, name: 'Faster Esports v1', tag: 'Détruit', note: 'site détruit', kind: 'crater', pos: at(284, 241), label: [0, 30, 'middle'], size: 18, region: 'south', desc: 'Bombardé par Faster.' },
  { n: 7, name: 'Faster Esports v2', tag: 'Détruit', note: 'site détruit', kind: 'crater', pos: at(320, 222), label: [16, 5, 'start'], size: 18, region: 'south', desc: 'Bombardé par Faster, lui aussi.' },
  { n: 8, name: 'Leo kingdom', tag: 'En ruine', note: 'ruines', kind: 'kingdom', pos: at(176, 50), label: [0, 78, 'middle'], size: 21, region: 'leo', desc: 'Un royaume en ruine : la citadelle est éventrée, les douves sont à sec et la vieille ville s’est effondrée. Seule la bannière tient encore.' },
  { n: 9, name: 'Groupe de pote nº4', tag: 'Reconstruction', note: 'en reconstruction', kind: 'village', pos: at(66, 50), label: [0, 28, 'middle'], size: 20, region: 'g4', desc: 'Le plus petit royaume, qui essaie de se reconstruire.' },
  { n: 10, name: 'BALLS ??!?', tag: 'Bruyant', note: 'manoir', kind: 'manor', pos: at(92, 224), label: [-16, 5, 'end'], size: 21, region: 'balls', desc: 'Un manoir très bruyant, avec un lac et une powerline à côté.' },
  { n: 11, name: 'Vipe', tag: 'Allié lointain', note: 'repaire', kind: 'town', pos: VIPE_AT, label: [0, 30, 'middle'], size: 24, region: 'vipe', desc: 'Repère secret magique, mais chaotique : VIP millionnaires, expatriés au Sénégal, fumeurs, doomscrolleurs TikTok. Très loin de Brighter, mais en étroite relation avec eux.' },
];

/** Built-up areas, where no forest grows. */
export const CLEARINGS: [number, number, number][] = [
  [...at(82, 135), 80],
  [...at(292, 112), 120],
  [...at(192, 142), 40],
  [...at(66, 50), 30],
  [...at(176, 50), 44],
  [...at(92, 224), 46],
  [...at(250, 214), 22],
  [...at(284, 241), 34],
  [...at(320, 222), 34],
  [...at(340, 58), 50],
];

/** Blocks of a town, as one path: a skewed street grid that thins out towards the edge. */
export function blocks(cx: number, cy: number, r: number, cell: number, seed: number, angle: number, avenue = 0): string {
  const rnd = seeded(seed);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const n = Math.ceil(r / cell) + 1;
  let d = '';
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      if (avenue && (i % avenue === 0 || j % avenue === 0)) continue;
      const u = i * cell;
      const v = j * cell;
      const dist = Math.hypot(u, v) / r;
      const edge = 0.75 + hash(i * 3.1 + seed, j * 1.7) * 0.4;
      if (dist > edge || rnd() < dist * 0.55) continue;
      const bw = cell * (0.55 + rnd() * 0.25);
      const bh = cell * (0.5 + rnd() * 0.25);
      const corners: P[] = [[u, v], [u + bw, v], [u + bw, v + bh], [u, v + bh]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
      d += toD(corners);
    }
  }
  return d;
}
