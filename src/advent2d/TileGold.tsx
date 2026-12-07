import { useEffect, useRef } from 'react';
import { startGold } from './goldSilk';

/** Day 5's gold silk behind the number: a door, the opening's copy of it, or the note's backdrop. */
export function GoldSilk({ light = 1, className = 'bv-gold-gl' }: { light?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gold = startGold(canvas, { light }, () => canvas.classList.add('is-ready'));
    gold.setMoving(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    return () => gold.stop();
  }, [light]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
