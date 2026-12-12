/*
 * Day 13's opening: the door flies to the centre like the others, then an edit in OpenAI's colours takes the whole
 * screen and closes on clawd-bar's line (edit.ts). Same options and controls as openingFx.ts: a click, Enter, Space or
 * Escape jumps to the burst. Kept out of the main bundle until day 13 (assets/day13/, deploy/day13-gate.conf): its
 * font, Roboto Flex, is declared by openai.css, so that this chunk holds only day 13's own modules.
 */

import type { Rect } from '../openingFx';
import { BOOM, createEdit, END, SWAP } from './edit';
import { DISPLAY, lerp, outBack, outCubic, span } from './kit';

interface Options {
  canvas: HTMLCanvasElement;
  card: HTMLElement;
  veil: HTMLElement;
  origin: Rect;
  onBoom(): void;
  onDone(): void;
}

export default function playDay13Opening({ canvas, card, veil, origin, onBoom, onDone }: Options) {
  const W = innerWidth;
  const H = innerHeight;
  // Sharp, but not so many pixels that the cuts drop frames.
  const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H)));
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  const cw = card.offsetWidth;
  const edit = createEdit(canvas, { W, H, ratio, cw });

  // Near black with a green light, instead of the calendar's night.
  veil.style.background = 'radial-gradient(circle at 50% 50%, rgb(16 120 92 / 0.5), rgb(10 12 11 / 0.95) 52%, rgb(4 5 5 / 0.98))';

  document.fonts
    ?.load(`900 64px ${DISPLAY}`)
    .then(() => document.fonts.load(`300 64px ${DISPLAY}`))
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
