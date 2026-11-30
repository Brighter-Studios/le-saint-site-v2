import type { CSSProperties } from 'react';
import { starPath } from '../scene/StarMark';
import './titlestar.css';

/** Dust thrown out by the impact: heading in degrees, distance in % of the star box, size in px. */
const BURST = [
  [8, 92, 5], [47, 66, 3], [83, 78, 4], [128, 104, 3], [161, 70, 5], [204, 96, 3],
  [238, 62, 4], [279, 88, 3], [312, 112, 5], [344, 72, 3],
];
/** Motes left circling the star: orbit radius in % of the box, size in px, period and head start in seconds. */
const MOTES = [
  [38, 3.5, 11, 0],
  [49, 2.5, 17, 6],
  [31, 2, 8, 3],
  [56, 3, 23, 15],
];

/**
 * The title's star, sitting on the ring: a shooting star falls onto it, bursts into a shockwave and leaves a soft,
 * dreaming light. Every layer rests in its final state, so the page without animations shows the finished star.
 */
export function TitleStar() {
  return (
    <span className="bv-tstar">
      <span className="bv-tstar__meteor">
        <i />
      </span>
      <span className="bv-tstar__flash" />
      <span className="bv-tstar__wave" />
      <span className="bv-tstar__wave bv-tstar__wave--late" />
      <span className="bv-tstar__ripple" />
      {BURST.map(([angle, reach, size]) => (
        <span
          key={angle}
          className="bv-tstar__spark"
          style={{ '--a': `${angle}deg`, '--r': reach / 100, '--s': `${size}px` } as CSSProperties}
        >
          <i />
        </span>
      ))}
      <span className="bv-tstar__body">
        <span className="bv-tstar__aura" />
        <span className="bv-tstar__rays" />
        <svg className="bv-tstar__star" viewBox="-50 -50 100 100">
          <defs>
          <linearGradient id="bv-tstar-iris" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a8e4ff" />
            <stop offset="0.35" stopColor="#f4eaff" />
            <stop offset="0.65" stopColor="#ffc4ec" />
            <stop offset="1" stopColor="#b79bff" />
          </linearGradient>
          <filter id="bv-tstar-soft" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.2" />
          </filter>
          </defs>
          <path d={starPath(46, 0.11)} fill="url(#bv-tstar-iris)" filter="url(#bv-tstar-soft)" />
          <path d={starPath(44, 0.085)} fill="url(#bv-tstar-iris)" />
          <path d={starPath(19, 0.12)} fill="#fff" transform="rotate(45)" opacity="0.65" />
          <path d={starPath(22, 0.15)} fill="#fff" />
          <circle r="4.5" fill="#fff" />
        </svg>
        {MOTES.map(([radius, size, period, head]) => (
          <span
            key={radius}
            className="bv-tstar__mote"
            style={{ '--r': radius / 100, '--s': `${size}px`, '--p': `${period}s`, '--d': `-${head}s` } as CSSProperties}
          >
            <i />
          </span>
        ))}
      </span>
    </span>
  );
}
