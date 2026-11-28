import { motion, useAnimationControls, useReducedMotion } from 'motion/react';
import { type CSSProperties, useEffect, useState } from 'react';
import { type CalendarDay, dayDate, humanWait } from './calendar';
import { PresentArt, type PresentVisual } from './PresentArt';
import { wrappingFor } from './wrapping';

export type PresentState = 'locked' | 'ready' | 'opened';

interface Props {
  day: CalendarDay;
  state: PresentState;
  now: number;
  /** True while this present is playing its unwrap before the panel opens. */
  unwrapping: boolean;
  /** True while its panel is open (the panel takes over the shared layout id). */
  panelOpen: boolean;
  arrived: boolean;
  onActivate(day: CalendarDay, origin: DOMRect): void;
}

export function Present({ day, state, now, unwrapping, panelOpen, arrived, onActivate }: Props) {
  const w = wrappingFor(day.n);
  const reduce = useReducedMotion();
  const shake = useAnimationControls();
  const [nudge, setNudge] = useState(false);
  const wait = Date.parse(day.unlockAt) - now;
  const big = day.n === 25;

  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(false), 2400);
    return () => clearTimeout(t);
  }, [nudge]);

  const visual: PresentVisual = unwrapping ? 'unwrapping' : state === 'opened' || panelOpen ? 'open' : 'wrapped';
  const label =
    state === 'locked'
      ? `Cadeau du ${dayDate(day)}, fermé, s'ouvre ${humanWait(wait)}`
      : state === 'ready'
        ? `Cadeau du ${dayDate(day)}, prêt à ouvrir`
        : `Cadeau du ${dayDate(day)}, déjà ouvert${day.title ? ` : ${day.title}` : ''}`;
  const hint =
    state === 'locked'
      ? `${dayDate(day)}, ${humanWait(wait)}`
      : state === 'ready'
        ? big
          ? 'Mon cadeau pour toi'
          : `${dayDate(day)}, à ouvrir`
        : (day.title ?? dayDate(day));

  const activate = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (state === 'locked') {
      setNudge(true);
      if (!reduce) void shake.start({ rotate: [0, -7, 6, -4, 2, 0], transition: { duration: 0.45 } });
      return;
    }
    onActivate(day, e.currentTarget.getBoundingClientRect());
  };

  return (
    <motion.div
      className={`present present--${state}${big ? ' present--big' : ''}`}
      style={{ '--w': `${w.w}px`, '--tilt': `${w.tilt}deg` } as CSSProperties}
      initial={arrived && !reduce ? { y: -140, opacity: 0, rotate: -12 } : false}
      animate={{ y: 0, opacity: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 14, mass: 0.9 }}
    >
      <motion.button
        type="button"
        className="present__button"
        aria-label={label}
        aria-describedby={nudge ? `nudge-${day.n}` : undefined}
        onClick={activate}
        animate={shake}
        whileTap={state === 'locked' ? undefined : { scale: 0.95 }}
      >
        <span className="present__floor-glow" aria-hidden="true" />
        <span className="present__bob">
          <PresentArt w={w} visual={visual} />
          {!panelOpen && <motion.span layoutId={`gift-${day.n}`} className="present__portal" aria-hidden="true" />}
        </span>
        <span className="present__tag" aria-hidden="true">
          {day.n}
        </span>
      </motion.button>
      <span className={`present__hint${nudge ? ' is-forced' : ''}`} id={`nudge-${day.n}`} role={nudge ? 'status' : undefined}>
        {nudge ? `Patience, il s'ouvre ${humanWait(wait)}` : hint}
      </span>
      {big && (
        <span className="present__from" aria-hidden="true">
          de la part de Suiveurtag
        </span>
      )}
    </motion.div>
  );
}
