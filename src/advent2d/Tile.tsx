import { motion } from 'motion/react';
import { type CSSProperties, type PointerEvent, memo, useState } from 'react';
import { type CalendarDay, dayDate, humanWait } from '../advent/calendar';
import { rng } from '../scene/rand';
import { GIFT_DAYS } from './giftDays';
import { GiftWrap } from './GiftWrap';
import './ready.css';
import { AsciiRain } from './AsciiRain';
import { TileNebula } from './TileNebula';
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
  const [refused, setRefused] = useState(false);
  const wait = Date.parse(day.unlockAt) - now;
  const eve = day.n === 24;
  const special = state === 'ready' || eve;

  const label =
    state === 'locked'
      ? `${dayDate(day)}, closed, opens ${humanWait(wait)}`
      : state === 'ready'
        ? `${dayDate(day)}, ready to open`
        : `${dayDate(day)}, already opened${day.title ? ` : ${day.title}` : ''}`;
  const hint =
    state === 'locked' ? humanWait(wait) : state === 'ready' ? 'Open gift' : (day.title ?? dayDate(day));

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (state === 'locked') {
      setRefused(true);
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
    refused && 'is-refused',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className="bv-cell" style={{ '--o': order, ...glowFor(day.n) } as CSSProperties}>
      <button
        type="button"
        className={cls}
        aria-label={label}
        onClick={onClick}
        onPointerMove={onMove}
      >
        <span className="bv-tile__glass" aria-hidden="true" />
        {state === 'opened' && day.cover && <TileCover src={day.cover} />}
        <span className="bv-tile__aurora" aria-hidden="true" />
        {day.n === 2 && (
          <span className="bv-tile__nebula" aria-hidden="true">
            <TileNebula />
          </span>
        )}
        {day.n === 3 && (
          <span className="bv-tile__hack" aria-hidden="true">
            <AsciiRain size={11} head="#f6ecff" trail="#b982ff" />
          </span>
        )}
        <span className="bv-tile__sheen" aria-hidden="true" />
        {state === 'ready' && GIFT_DAYS.has(day.n) && <GiftWrap />}
        {state === 'ready' && (
          <>
            <span className="bv-tile__wave" aria-hidden="true" />
            <span className="bv-tile__wave bv-tile__wave--echo" aria-hidden="true" />
          </>
        )}
        <span className="bv-tile__num" aria-hidden="true">
          {String(day.n).padStart(2, '0')}
        </span>
        {state === 'ready' && (
          <span className="bv-tile__cue" aria-hidden="true">
            Open
          </span>
        )}
        {isNext && state === 'locked' && (
          <span className="bv-tile__cue" aria-hidden="true">
            {humanWait(wait)}
          </span>
        )}
        {state !== 'ready' && <Sparkle size={30} className="bv-tile__spark" />}
        {arrived && <span className="bv-tile__comet" aria-hidden="true" />}
        <span className="bv-tile__flash" aria-hidden="true" />
        {refused && <span className="bv-tile__refuse" aria-hidden="true" onAnimationEnd={() => setRefused(false)} />}
        {!panelOpen && !opening && <motion.span layoutId={`bv-gift-${day.n}`} className="bv-tile__portal" style={{ borderRadius: 14 }} aria-hidden="true" />}
      </button>
      <span className="bv-hint">{hint}</span>
    </li>
  );
});

function TileCover({ src }: { src: string }) {
  return (
    <span className="bv-tile__cover" aria-hidden="true">
      {/* A missing picture leaves the plain open door. */}
      <img src={src} alt="" decoding="async" draggable={false} onError={(e) => (e.currentTarget.hidden = true)} />
    </span>
  );
}

/**
 * The opened door exactly as the calendar shows it, without its button: same glass, cover, aurora, number and star.
 * Day 25 has no door on the calendar, so it borrows the golden glass of the 24th.
 */
export function TileFace({ day, className }: { day: CalendarDay; className?: string }) {
  const eve = day.n >= 24;
  const cls = ['bv-tile', 'bv-tile--opened', eve && 'bv-tile--eve', eve && 'bv-tile--special', className].filter(Boolean).join(' ');
  return (
    <span className={cls} style={glowFor(day.n) as CSSProperties} aria-hidden="true">
      <span className="bv-tile__glass" />
      {day.cover && <TileCover src={day.cover} />}
      <span className="bv-tile__aurora" />
      <span className="bv-tile__num">{String(day.n).padStart(2, '0')}</span>
      <Sparkle size={30} className="bv-tile__spark" />
    </span>
  );
}
