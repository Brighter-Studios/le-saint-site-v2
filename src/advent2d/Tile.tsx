import { motion } from 'motion/react';
import { type CSSProperties, type PointerEvent, memo, useEffect, useState } from 'react';
import { type CalendarDay, dayDate, humanWait } from '../advent/calendar';
import { rng } from '../scene/rand';
import { Sparkle } from './Sparkle';

export type TileState = 'locked' | 'ready' | 'opened';

interface Props {
  day: CalendarDay;
  state: TileState;
  now: number;
  /** Position in the intro cascade. */
  order: number;
  /** The next door to unlock: shows its own countdown. */
  isNext: boolean;
  opening: boolean;
  panelOpen: boolean;
  arrived: boolean;
  onActivate(day: CalendarDay, origin: DOMRect): void;
}

const GLOWS = ['#ff8fd0', '#8fb0ff', '#c08cff', '#ffa7c4', '#9d9bff', '#ff9ee6'];

/** Each door keeps the same aurora reflection from one visit to the next. */
function glowFor(n: number) {
  const r = rng(n * 97 + 3);
  return {
    '--ga': GLOWS[Math.floor(r() * GLOWS.length)],
    '--gb': GLOWS[Math.floor(r() * GLOWS.length)],
    '--gx': `${Math.round(20 + r() * 60)}%`,
    '--gs': (0.55 + r() * 0.45).toFixed(2),
  };
}

export const Tile = memo(function Tile({ day, state, now, order, isNext, opening, panelOpen, arrived, onActivate }: Props) {
  const [nudge, setNudge] = useState(0);
  const wait = Date.parse(day.unlockAt) - now;
  const eve = day.n === 24;
  const special = state === 'ready' || eve;

  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(0), 2600);
    return () => clearTimeout(t);
  }, [nudge]);

  const label =
    state === 'locked'
      ? `${dayDate(day)}, closed, opens ${humanWait(wait)}`
      : state === 'ready'
        ? `${dayDate(day)}, ready to open`
        : `${dayDate(day)}, already opened${day.title ? ` : ${day.title}` : ''}`;
  const hint =
    state === 'locked' ? `${dayDate(day)} · ${humanWait(wait)}` : state === 'ready' ? 'Open gift' : (day.title ?? dayDate(day));

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (state === 'locked') {
      setNudge((k) => k + 1);
      // Web Animations instead of a remount, so keyboard focus stays on the door.
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        e.currentTarget.animate(
          [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 460, easing: 'ease-out', composite: 'add' },
        );
      }
      return;
    }
    onActivate(day, e.currentTarget.getBoundingClientRect());
  };

  // Specular highlight follows the pointer across the glass.
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  const cls = [
    'bv-tile',
    `bv-tile--${state}`,
    eve && 'bv-tile--eve',
    special && 'bv-tile--special',
    isNext && 'is-next',
    opening && 'is-opening',
    arrived && 'is-arriving',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className="bv-cell" style={{ '--o': order, ...glowFor(day.n) } as CSSProperties}>
      <button
        type="button"
        className={cls}
        aria-label={label}
        aria-describedby={nudge ? `bv-nudge-${day.n}` : undefined}
        onClick={onClick}
        onPointerMove={onMove}
      >
        <span className="bv-tile__glass" aria-hidden="true" />
        <span className="bv-tile__aurora" aria-hidden="true" />
        <span className="bv-tile__sheen" aria-hidden="true" />
        {special && (
          <>
            <svg className="bv-tile__orbit" viewBox="0 0 200 100" aria-hidden="true">
              <ellipse cx="100" cy="52" rx="92" ry="22" transform="rotate(-12 100 52)" pathLength={1} />
            </svg>
            <Sparkle size={92} pinch={0.07} halo={false} className="bv-tile__heart" />
          </>
        )}
        <span className="bv-tile__num" aria-hidden="true">
          {String(day.n).padStart(2, '0')}
        </span>
        {state === 'opened' && day.title && (
          <span className="bv-tile__title" aria-hidden="true">
            {day.title}
          </span>
        )}
        {state === 'ready' && (
          <span className="bv-tile__cue" aria-hidden="true">
            to open
          </span>
        )}
        {isNext && state === 'locked' && (
          <span className="bv-tile__cue" aria-hidden="true">
            {humanWait(wait)}
          </span>
        )}
        <Sparkle size={30} className="bv-tile__spark" />
        {arrived && <span className="bv-tile__comet" aria-hidden="true" />}
        <span className="bv-tile__flash" aria-hidden="true" />
        {!panelOpen && <motion.span layoutId={`bv-gift-${day.n}`} className="bv-tile__portal" style={{ borderRadius: 14 }} aria-hidden="true" />}
      </button>
      <span className={`bv-hint${nudge ? ' is-forced' : ''}`} id={`bv-nudge-${day.n}`} role={nudge ? 'status' : undefined}>
        {nudge ? `Please wait, it opens ${humanWait(wait)}` : hint}
      </span>
    </li>
  );
});
