/*
 * Day 12's opening: the door flies to the centre like the others, then an edit takes the whole screen and ends
 * on Clawd (edit.ts). Same options and controls as openingFx.ts: a click, Enter, Space or Escape jumps to the
 * burst. Kept out of the main bundle until day 12 (assets/day12/, deploy/day12-gate.conf).
 */

import type { Rect } from '../openingFx';
import { BOOM, createEdit, END, SWAP } from './edit';
import { lerp, outBack, outCubic, span } from './kit';

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

export default function playDay12Opening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const W = innerWidth;
  const H = innerHeight;
  // Sharp, but not so many pixels that the cuts drop frames.
  const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H)));
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  const cw = card.offsetWidth;
  const edit = createEdit(canvas, { W, H, ratio, cw });

  // Anthropic's warm slate instead of the calendar's night.
  veil.style.background = 'radial-gradient(circle at 50% 50%, rgb(74 44 30 / 0.62), rgb(20 20 19 / 0.95) 52%, rgb(12 11 10 / 0.98))';

  document.fonts
    ?.load(`400 64px "Young Serif"`)
    .then(() => document.fonts.load(`800 64px "Bricolage Grotesque Variable"`))
    .then(() => edit.refit())
    .catch(() => {});

  let t = 0;
  let last = 0;
  let raf = 0;
  let boomed = false;

  const frame = (now: number) => {
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    t += dt;

    if (t < SWAP) {
      // The door leaves its place and lands at the centre with a little overshoot.
      const flight = span(t, 0, 720);
      const lift = outBack(outCubic(flight) * 0.35 + flight * 0.65);
      const from = origin.width / cw;
      const dx = lerp(origin.x + origin.width / 2 - W / 2, 0, lift);
      const dy = lerp(origin.y + origin.height / 2 - H / 2, 0, lift) - Math.sin(flight * Math.PI) * 60;
      const side = origin.x + origin.width / 2 < W / 2 ? -1 : 1;
      const tip = (1 - flight) ** 2;
      card.style.transform = `translate(${dx}px, ${dy}px) perspective(900px) rotateX(${tip * 30}deg) rotateY(${tip * 26 * side}deg) scale(${lerp(from, 1, lift)})`;
      card.style.setProperty('--charge', (0.6 * span(t, 300, SWAP)).toFixed(3));
    } else if (card.style.visibility !== 'hidden') {
      // From here the canvas draws everything, the door included.
      card.style.visibility = 'hidden';
    }
    veil.style.opacity = String(t < BOOM ? 0.95 * span(t, 0, 500) : 0.95 * (1 - span(t, BOOM + 60, BOOM + 700)));

    edit.draw(t);

    if (t >= BOOM && !boomed) {
      boomed = true;
      onBoom();
    }
    if (t >= END) {
      onDone();
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    /** Jumps to the burst. */
    skip() {
      if (t < BOOM) {
        card.style.visibility = 'hidden';
        t = BOOM - 1;
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      edit.dispose();
    },
  };
}
