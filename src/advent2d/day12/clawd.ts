/**
 * Clawd, the little mascot of Claude Code, as its welcome banner draws it in block characters:
 *
 *    ▐▛███▜▌
 *   ▝▜█████▛▘
 *     ▘▘ ▝▝
 *
 * A block quadrant is twice as tall as it is wide, so in square units Clawd is 18 wide and 10 tall:
 * a 12 × 8 body with two eyes (1 × 2), an arm (2 × 2) on each side and four legs (1 × 2).
 * Here it is drawn as a thick block of clay, turned a little so its sides and top show.
 */

import type { Ctx } from './kit';

export const CLAWD_W = 18;
export const CLAWD_H = 10;

const LEGS = [4, 6, 11, 13];
const EYES = [5, 12];

/** Centres of Clawd's pixels, cut `n` × `n` per unit, eyes left out: where the dust lands when Clawd assembles. */
export function clawdDots(n = 2): [number, number][] {
  const cells: [number, number][] = [];
  for (let y = 0; y < 8; y++) for (let x = 3; x < 15; x++) if (!((y === 2 || y === 3) && EYES.includes(x))) cells.push([x, y]);
  for (const ax of [1, 2, 15, 16]) for (let y = 4; y < 6; y++) cells.push([ax, y]);
  for (const x of LEGS) for (let y = 8; y < 10; y++) cells.push([x, y]);
  const dots: [number, number][] = [];
  for (const [x, y] of cells) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) dots.push([x + (i + 0.5) / n, y + (j + 0.5) / n]);
  return dots;
}

export interface Pose {
  /** Centre, in px. */
  x: number;
  /** Ground line under the feet, in px. */
  y: number;
  /** One Clawd unit, in px. */
  unit: number;
  sx?: number;
  sy?: number;
  /** Turn in radians: shows a side. */
  yaw?: number;
  /** Thickness, in units. */
  depth?: number;
  /** How far each arm is raised, in units. */
  arms?: readonly [number, number];
  /** 0..1, legs folded up (in the air). */
  tuck?: number;
  /** 0..1, eyes closed. */
  blink?: number;
  /** Eyes shifted sideways, in units. */
  look?: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function drawClawd(g: Ctx, p: Pose) {
  const sx = p.sx ?? 1;
  const sy = p.sy ?? 1;
  const yaw = p.yaw ?? 0;
  const depth = p.depth ?? 3.2;
  const [armL, armR] = p.arms ?? [0, 0];
  const blink = p.blink ?? 0;
  const look = p.look ?? 0;
  const legH = 2 - 1.1 * (p.tuck ?? 0);

  const fx = Math.cos(yaw) * p.unit * sx;
  const fy = p.unit * sy;
  // One unit of depth, on screen: sideways with the turn, and up (seen from a little above).
  const ex = Math.sin(yaw) * p.unit * sx;
  const ey = -0.34 * p.unit * sy;
  const X = (u: number, z: number) => p.x + (u - 9) * fx + z * ex;
  const Y = (v: number, z: number) => p.y + (v - 10) * fy + z * ey;

  const boxes: Box[] = [
    { x: 3, y: 0, w: 12, h: 8 },
    { x: 1, y: 4 - armL, w: 2, h: 2 },
    { x: 15, y: 4 - armR, w: 2, h: 2 },
    ...LEGS.map((x) => ({ x, y: 8, w: 1, h: legH })),
  ];
  const rect = (b: Box, z: number) => g.rect(X(b.x, z), Y(b.y, z), b.w * fx, b.h * fy);

  // The thickness: copies of the outline, from the back to the front, darker further back.
  const steps = Math.min(64, Math.max(3, Math.ceil((depth * Math.max(Math.abs(ex), Math.abs(ey))) / 1.4)));
  for (let i = steps; i >= 1; i--) {
    const k = i / steps;
    g.fillStyle = `rgb(${Math.round(166 - 52 * k)}, ${Math.round(79 - 28 * k)}, ${Math.round(50 - 18 * k)})`;
    g.beginPath();
    for (const b of boxes) rect(b, depth * k);
    g.fill();
  }

  // The tops of the body and arms catch the light.
  g.fillStyle = '#ef9f80';
  for (const b of boxes.slice(0, 3)) {
    g.beginPath();
    g.moveTo(X(b.x, 0), Y(b.y, 0));
    g.lineTo(X(b.x + b.w, 0), Y(b.y, 0));
    g.lineTo(X(b.x + b.w, depth), Y(b.y, depth));
    g.lineTo(X(b.x, depth), Y(b.y, depth));
    g.closePath();
    g.fill();
  }

  // The face.
  const face = g.createLinearGradient(0, Y(0, 0), 0, Y(10, 0));
  face.addColorStop(0, '#e58c6b');
  face.addColorStop(0.7, '#d97757');
  face.addColorStop(1, '#c8653f');
  g.fillStyle = face;
  g.beginPath();
  for (const b of boxes) rect(b, 0);
  g.fill();

  // Eyes, which close to a line when Clawd blinks.
  const eh = 2 * (1 - 0.86 * blink);
  g.fillStyle = '#141413';
  g.beginPath();
  for (const e of EYES) g.rect(X(e + look, 0), Y(3 - eh / 2, 0), fx, eh * fy);
  g.fill();
}
