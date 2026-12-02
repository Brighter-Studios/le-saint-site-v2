import { useEffect, useRef } from 'react';
import './opening.css';
import { playOpening, type Rect } from './openingFx';
import { playNebulaOpening } from './openingNebula';

/** Days with their own opening; the others use the burst of openingFx.ts. */
const OPENINGS: Record<number, typeof playOpening> = { 2: playNebulaOpening };
import { GIFT_DAYS } from './giftDays';
import { GiftWrap } from './GiftWrap';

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
    const play = OPENINGS[n] ?? playOpening;
    const fx = play({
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
    const onKey = (e: KeyboardEvent) => {
      if (burst || e.repeat || !['Escape', 'Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      fx.skip();
    };
    const el = root.current!;
    el.addEventListener('click', fx.skip);
    addEventListener('keydown', onKey);
    return () => {
      fx.stop();
      el.removeEventListener('click', fx.skip);
      removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={root} className="bv-opening" aria-hidden="true">
      <div ref={veil} className="bv-opening__veil" />
      <div ref={card} className="bv-opening__card">
        <span className="bv-opening__halo" />
        <span className="bv-opening__glass" />
        {GIFT_DAYS.has(n) && <GiftWrap />}
        <span className="bv-opening__num">{String(n).padStart(2, '0')}</span>
        <span className="bv-opening__white" />
      </div>
      <canvas ref={canvas} className="bv-opening__canvas" />
    </div>
  );
}
