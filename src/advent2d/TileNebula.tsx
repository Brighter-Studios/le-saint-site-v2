import { useEffect, useRef } from 'react';
import { startDream } from './dreamSky';

/** The collection's own dream sky, shrunk into a door: the same nebula, turning slowly behind the number. */
export function TileNebula() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dream = startDream(canvas, () => canvas.classList.add('is-ready'));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    dream.setMoving(!still);
    return () => dream.stop();
  }, []);
  return <canvas ref={ref} className="bv-tile__nebula-gl" aria-hidden="true" />;
}
