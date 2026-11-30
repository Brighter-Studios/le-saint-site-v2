import { motion } from 'motion/react';
import { memo, useEffect, useState } from 'react';
import { type CalendarDay, humanWait } from '../advent/calendar';
import { starPath } from '../scene/StarMark';
import type { TileState } from './Tile';

interface Props {
  day: CalendarDay;
  state: TileState;
  now: number;
  opening: boolean;
  panelOpen: boolean;
  arrived: boolean;
  onActivate(day: CalendarDay, origin: DOMRect): void;
}

/** Day 25 is the star resting on the snow: the gift from Suiveurtag on Christmas Day. */
export const StarGift = memo(function StarGift({ day, state, now, opening, panelOpen, arrived, onActivate }: Props) {
  const [nudge, setNudge] = useState(0);
  const wait = Date.parse(day.unlockAt) - now;

  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(0), 2600);
    return () => clearTimeout(t);
  }, [nudge]);

  const label =
    state === 'locked'
      ? `Le cadeau de Christmas, 25 décembre, opens ${humanWait(wait)}`
      : state === 'ready'
        ? 'Le cadeau de Christmas, ready to open'
        : `Le cadeau de Christmas, already opened${day.title ? ` : ${day.title}` : ''}`;

  return (
    <div className="bv-star-gift">
      <button
        type="button"
        className={`bv-star bv-star--${state}${opening ? ' is-opening' : ''}${arrived ? ' is-arriving' : ''}`}
        aria-label={label}
        aria-describedby={nudge ? 'bv-nudge-25' : undefined}
        onClick={(e) => {
          if (state === 'locked') {
            setNudge((k) => k + 1);
            return;
          }
          onActivate(day, e.currentTarget.getBoundingClientRect());
        }}
      >
        <span className="bv-star__halo" aria-hidden="true" />
        <span className="bv-star__flare" aria-hidden="true" />
        <span className="bv-star__shape" aria-hidden="true">
          <svg className="bv-star__rays" viewBox="-100 -100 200 200">
            <path d={starPath(96, 0.05)} fill="url(#bv-star25)" opacity="0.5" transform="rotate(45) scale(0.42)" />
          </svg>
          <svg className="bv-star__body" viewBox="-100 -100 200 200">
            <defs>
              <radialGradient id="bv-star25">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.3" stopColor="#fff1fb" />
                <stop offset="0.7" stopColor="#f3b6ff" />
                <stop offset="1" stopColor="#b48cff" />
              </radialGradient>
            </defs>
            <path d={starPath(96, 0.07)} fill="url(#bv-star25)" />
            <path d={starPath(34, 0.14)} fill="#fff" />
          </svg>
        </span>
        {!panelOpen && <motion.span layoutId="bv-gift-25" className="bv-star__portal" style={{ borderRadius: 999 }} aria-hidden="true" />}
      </button>
      <span className={`bv-hint bv-hint--star${nudge ? ' is-forced' : ''}`} id="bv-nudge-25" role={nudge ? 'status' : undefined}>
        {nudge
          ? `Le 25, c'est moi qui offre. Encore ${humanWait(wait).replace('dans ', '')}`
          : state === 'locked'
            ? `December 25 · a gift from Suiveurtag`
            : state === 'ready'
              ? 'Open gift de Christmas'
              : (day.title ?? 'Le cadeau de Christmas')}
      </span>
    </div>
  );
});
