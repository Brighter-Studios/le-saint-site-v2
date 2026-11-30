import { type CSSProperties, memo } from 'react';
import './stargift.css';
import type { TileState } from './Tile';

/** A four-point sparkle with concave sides, drawn in a -100..100 box. */
const sparkle = (r: number, pinch: number) =>
  `M0,${-r} Q${pinch},${-pinch} ${r},0 Q${pinch},${pinch} 0,${r} Q${-pinch},${pinch} ${-r},0 Q${-pinch},${-pinch} 0,${-r}Z`;

interface Props {
  state: TileState;
  /**
   * How awake the star is, 0 to 1: 0 = faint and colourless, 1 = full light.
   * Defaults to 0 while locked and 1 once the 25th is here. Raise it day by day for the build-up.
   */
  wake?: number;
}

/** Day 25 is a secret: a quiet star resting under the calendar. Decorative only. */
export const StarGift = memo(function StarGift({ state, wake }: Props) {
  const level = Math.min(1, Math.max(0, wake ?? (state === 'locked' ? 0 : 1)));

  return (
    <div className="bv-star-gift" aria-hidden="true">
      <div className="bv-star" style={{ '--wake': level } as CSSProperties}>
        <span className="bv-star__glow" />
        <svg className="bv-star__mark" viewBox="-100 -100 200 200">
          <defs>
            <linearGradient id="bv-star25" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0" stopColor="#fff6fd" />
              <stop offset="0.55" stopColor="#e6d6ff" />
              <stop offset="1" stopColor="#c9b2ff" />
            </linearGradient>
          </defs>
          <g className="bv-star__inner">
            <path d={sparkle(54, 7)} fill="none" stroke="#e2d4ff" strokeWidth="1.4" transform="rotate(45)" />
          </g>
          <path d={sparkle(96, 9)} fill="url(#bv-star25)" fillOpacity="0.16" stroke="url(#bv-star25)" strokeWidth="2" />
          <circle r="4.5" fill="#fff6fd" />
        </svg>
      </div>
    </div>
  );
});
