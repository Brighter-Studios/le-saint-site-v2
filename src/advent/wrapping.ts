/** Each present's wrapping, fixed per day so it is recognisable from one visit to the next. */
export type Pattern = 'plain' | 'stripes' | 'dots' | 'stars' | 'checks';

export interface Wrapping {
  paper: string;
  shade: string;
  motif: string;
  ribbon: string;
  pattern: Pattern;
  /** Width in px at desktop scale. */
  w: number;
  /** Body height / width. */
  ratio: number;
  tilt: number;
}

const PAPERS: [string, string, string][] = [
  // paper, darker side, motif
  ['#6b2d4f', '#4b1e37', '#e9b85a'], // plum
  ['#d08a2e', '#a96a1c', '#fbe7c0'], // ochre
  ['#23406b', '#172c4c', '#d7e8f5'], // ink blue
  ['#7f9a78', '#5f7a59', '#f1e6d0'], // sage
  ['#efe0c2', '#d4c09b', '#a9472b'], // cream
  ['#a9472b', '#7f3220', '#f1e6d0'], // rust
  ['#2f5546', '#1f3d32', '#e9b85a'], // pine
  ['#c7a2d9', '#9f7bb4', '#fff4fb'], // lilac
];
const RIBBONS = ['#e9b85a', '#f4ead5', '#c9b3f5', '#8d2f2a', '#e9b85a', '#f4ead5'];
const PATTERNS: Pattern[] = ['stripes', 'dots', 'plain', 'stars', 'checks', 'dots', 'plain', 'stripes'];

export function wrappingFor(n: number): Wrapping {
  if (n === 25) {
    return { paper: '#3a2a5c', shade: '#271c41', motif: '#f3a6ee', ribbon: '#e9b85a', pattern: 'stars', w: 148, ratio: 0.78, tilt: 0 };
  }
  const p = PAPERS[(n * 5) % PAPERS.length];
  const sizes = [70, 84, 62, 96, 76, 88, 66, 80];
  return {
    paper: p[0],
    shade: p[1],
    motif: p[2],
    ribbon: RIBBONS[(n * 7) % RIBBONS.length],
    pattern: PATTERNS[(n * 3) % PATTERNS.length],
    w: sizes[(n * 11) % sizes.length],
    ratio: [0.62, 0.8, 0.95, 0.7][(n * 13) % 4],
    tilt: [-3, 2, 0, 4, -2, 1][(n * 17) % 6],
  };
}

/** Where each day sits in the room. Within a zone, days read left to right in order. */
export const ZONES = {
  mantel: [3, 8, 11, 17, 22],
  pileBack: [1, 6, 9, 12],
  pileFront: [14, 18, 20, 24],
  floor: [2, 4, 5, 7, 10, 13, 15, 16, 19, 21, 23],
} as const;
