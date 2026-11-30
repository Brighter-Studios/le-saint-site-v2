import { type CSSProperties, memo } from 'react';
import { TitleStar } from './TitleStar';

const WORD = 'Advent';
// One ellipse split at its left and right ends: the top arc passes behind the word, the bottom arc in front.
const TOP_ARC = 'M30 128A290 70 0 0 1 610 128';
const BOTTOM_ARC = 'M610 128A290 70 0 0 1 30 128';

function Orbit({ d, layer }: { d: string; layer: 'back' | 'front' }) {
  return (
    <svg className={`bv-orbit bv-orbit--${layer}`} viewBox="0 0 640 240" aria-hidden="true">
      <g transform="rotate(-9 320 128)">
        <path className="bv-orbit__glow" d={d} pathLength={1} stroke="url(#bv-orbit-grad)" filter="url(#bv-orbit-blur)" />
        <path className="bv-orbit__line" d={d} pathLength={1} stroke="url(#bv-orbit-grad)" />
      </g>
    </svg>
  );
}

export const Title = memo(function Title() {
  return (
    <header className="bv-head">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="bv-orbit-grad" gradientUnits="userSpaceOnUse" x1="30" x2="610" y1="0" y2="0">
            <stop offset="0" stopColor="#d7b4ff" />
            <stop offset="0.18" stopColor="#9a74ff" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#a985ff" stopOpacity="0.35" />
            <stop offset="0.78" stopColor="#ff9fdc" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffe6f7" />
          </linearGradient>
          <filter id="bv-orbit-blur" x="-10%" y="-60%" width="120%" height="220%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
        </defs>
      </svg>
      <p className="bv-brand">
        <span className="bv-rule" />
        <span className="bv-brand__name">
          Brighter Builds<sup>®</sup>
        </span>
        <span className="bv-rule bv-rule--r" />
      </p>
      <h1 className="bv-title">
        <span className="sr-only">Advent 2026, le calendrier de l'avent Brighter</span>
        <span className="bv-title__stage" aria-hidden="true">
          <Orbit d={TOP_ARC} layer="back" />
          <span className="bv-title__word">
            {[...WORD].map((ch, i) => (
              <span key={i} className="bv-title__letter" style={{ '--i': i } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
          <Orbit d={BOTTOM_ARC} layer="front" />
          {/* The same box as the orbits, so the star stays on the ring at every size. */}
          <span className="bv-orbit bv-orbit--star">
            <TitleStar />
          </span>
        </span>
      </h1>
      <p className="bv-year" aria-hidden="true">
        <span className="bv-rule" />
        <span>2026</span>
        <span className="bv-rule bv-rule--r" />
      </p>
    </header>
  );
});
