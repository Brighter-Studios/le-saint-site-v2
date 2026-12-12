import { useEffect, useRef } from 'react';
import './opening.css';
import { playOpening, type Rect } from './openingFx';
import { playNebulaOpening } from './openingNebula';

/** Days with their own opening; the others use the burst of openingFx.ts. */
const OPENINGS: Record<number, typeof playOpening> = { 2: playNebulaOpening };
/** Openings kept out of the main bundle until their day (served from assets/dayN/, closed by nginx before then). */
const LATER: Record<number, () => Promise<typeof playOpening>> = {
  3: () => import('./day3/openingHack').then((m) => m.playHackOpening),
  5: () => import('./day5/openingGold').then((m) => m.playGoldOpening),
  12: () => import('./day12/opening').then((m) => m.default),
  13: () => import('./day13/opening').then((m) => m.default),
};
import { GIFT_DAYS } from './giftDays';
import { GiftWrap } from './GiftWrap';
import { KnotMark } from './KnotMark';
import { GOLD_DAY, OPENAI_DAY } from './Tile';
import { GoldSilk } from './TileGold';
import './gold.css';

interface Props {
  n: number;
  /** Where the door sits in the calendar. */
  origin: Rect;
  /** The door bursts: time to show what was inside. */
  onBoom(): void;
  onDone(): void;
}

/** Full-screen opening of a door. A click, Enter, Space or Escape jumps straight to the burst. */
export function Opening({ n, origin, onBoom, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onBoom, onDone });
  useEffect(() => {
    callbacks.current = { onBoom, onDone };
  });
  const start = useRef(origin);

  useEffect(() => {
    let burst = false;
    let dead = false;
    let fx: ReturnType<typeof playOpening> | null = null;
    const begin = (play: typeof playOpening) => {
      if (dead) return;
      fx = play({
        canvas: canvas.current!,
        card: card.current!,
        veil: veil.current!,
        origin: start.current,
        onBoom: () => {
          burst = true;
          // From here on the panel underneath takes the clicks.
          root.current?.classList.add('is-burst');
          callbacks.current.onBoom();
        },
        onDone: () => callbacks.current.onDone(),
      });
    };
    const later = LATER[n];
    if (later) later().then(begin, () => begin(playOpening));
    else begin(OPENINGS[n] ?? playOpening);
    const skip = () => fx?.skip();
    const onKey = (e: KeyboardEvent) => {
      if (burst || e.repeat || !['Escape', 'Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      skip();
    };
    const el = root.current!;
    el.addEventListener('click', skip);
    addEventListener('keydown', onKey);
    return () => {
      dead = true;
      fx?.stop();
      el.removeEventListener('click', skip);
      removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={root} className={`bv-opening${n === 3 ? ' bv-opening--hack' : n === GOLD_DAY ? ' bv-opening--gold' : n === OPENAI_DAY ? ' bv-opening--openai' : ''}`} aria-hidden="true">
      <div ref={veil} className="bv-opening__veil" />
      <div ref={card} className="bv-opening__card">
        <span className="bv-opening__halo" />
        {n === GOLD_DAY && (
          <span className="bv-opening__gold">
            <GoldSilk />
          </span>
        )}
        <span className="bv-opening__glass" />
        {n === OPENAI_DAY && <KnotMark className="bv-opening__knot" />}
        {GIFT_DAYS.has(n) && <GiftWrap />}
        <span className="bv-opening__num">{String(n).padStart(2, '0')}</span>
        <span className="bv-opening__white" />
      </div>
      <canvas ref={canvas} className="bv-opening__canvas" />
    </div>
  );
}
