import { motion, useReducedMotion } from 'motion/react';
import { Component, type ComponentType, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type CalendarDay, dayDate, WING_LABEL } from '../advent/calendar';
import { loadDay } from '../advent/loadDay';
import type { DayProps } from '../kit/api';
import { AsciiRain } from './AsciiRain';
import { Sparkle } from './Sparkle';
import { GoldSilk } from './TileGold';
import { ClaudeSpark } from './ClaudeSpark';
import { KnotMark } from './KnotMark';
import { CLAUDE_DAY, GOLD_DAY, OPENAI_DAY, TileFace } from './Tile';

type Load = { status: 'loading' } | { status: 'ready'; Day: ComponentType<DayProps> } | { status: 'error' } | { status: 'empty' };

function Notice({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="bv-panel__notice">
      <Sparkle size={34} />
      <p className="bv-panel__notice-title">{title}</p>
      <p>{children}</p>
      {action}
    </div>
  );
}

class DayBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('day render failed', error);
  }
  render() {
    if (this.state.failed) {
      return (
        <Notice title="This gift could not be displayed.">
          Refresh the page. If this continues, there may be an issue with today’s content.
        </Notice>
      );
    }
    return this.props.children;
  }
}

interface Props {
  day: CalendarDay;
  prev?: CalendarDay;
  next?: CalendarDay;
  /** The door is bursting open: the panel comes out of the light. */
  burst: boolean;
  onClose(): void;
  onGo(day: CalendarDay): void;
}

const ease = [0.23, 1, 0.32, 1] as const;

export function Panel({ day, prev, next, burst, onClose, onGo }: Props) {
  const reduce = useReducedMotion();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const big = day.n === 25;
  const dayRef = useRef(day);
  // Layout effects run before effects, so the loader below always reads the current day.
  useLayoutEffect(() => {
    dayRef.current = day;
  });

  // Calendar refreshes (SSE hello, overdue retries) replace the day object: reload only when the day really changes.
  useEffect(() => {
    let alive = true;
    const day = dayRef.current;
    if (!day.ready) {
      setLoad({ status: 'empty' });
      return;
    }
    setLoad({ status: 'loading' });
    loadDay(day)
      .then((m) => alive && setLoad({ status: 'ready', Day: m.default }))
      .catch(() => alive && setLoad({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [day.n, day.ready, day.version, attempt]);

  // Focus, Escape, focus trap and scroll lock.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), iframe, video, [tabindex]:not([tabindex="-1"])',
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, [onClose, day.n]);

  const stagger = (i: number) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 14, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { delay: reduce ? 0 : 0.22 + i * 0.07, duration: 0.6, ease }, transitionEnd: { filter: 'none' } },
  });

  return (
    <div className="bv-panel-layer" role="presentation">
      <motion.div
        className="bv-panel-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        layoutId={reduce ? undefined : `bv-gift-${day.n}`}
        className={`bv-panel${big ? ' bv-panel--star' : ''}${day.n === GOLD_DAY ? ' bv-panel--gold' : ''}${day.n === CLAUDE_DAY ? ' bv-panel--claude' : ''}${day.n === OPENAI_DAY ? ' bv-panel--openai' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bv-panel-title"
        style={{ borderRadius: 26 }}
        initial={reduce ? { opacity: 0 } : burst ? { opacity: 0, scale: 0.3 } : undefined}
        animate={reduce ? { opacity: 1 } : burst ? { opacity: 1, scale: 1 } : undefined}
        exit={reduce ? { opacity: 0 } : undefined}
        transition={
          burst
            ? { type: 'spring', duration: 0.8, bounce: 0.28, delay: 0.12, opacity: { duration: 0.25, delay: 0.12 } }
            : { type: 'spring', stiffness: 190, damping: 26, mass: 0.9 }
        }
      >
        {day.n === GOLD_DAY && (
          <div className="bv-panel__gold" aria-hidden="true">
            <GoldSilk light={0.42} />
          </div>
        )}
        {day.n === CLAUDE_DAY && <ClaudeSpark className="bv-panel__claude-spark" />}
        {day.n === OPENAI_DAY && <KnotMark className="bv-panel__openai-knot" />}
        {day.n === 3 && (
          <div className="bv-panel__hack" aria-hidden="true">
            <AsciiRain size={14} />
          </div>
        )}
        <motion.div className="bv-panel__inner" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: reduce ? 0 : 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
          <header className="bv-panel__head">
            <div className="bv-panel__sky" aria-hidden="true" />
            <motion.div className="bv-panel__door" {...stagger(0)}>
              <TileFace day={day} />
            </motion.div>
            <div className="bv-panel__heading">
              <motion.p className="bv-panel__date" {...stagger(1)}>
                <span>{big ? '25 December · from Suiveurtag' : dayDate(day)}</span>
                {day.wing && <span className={`bv-panel__wing bv-panel__wing--${day.wing}`}>{WING_LABEL[day.wing]}</span>}
              </motion.p>
              <motion.h2 id="bv-panel-title" className="bv-panel__title" {...stagger(2)}>
                {day.title ?? (big ? 'My gift' : 'Gift of the day')}
              </motion.h2>
              {day.tags && day.tags.length > 0 && (
                <motion.ul className="bv-panel__tags" {...stagger(3)}>
                  {day.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </motion.ul>
              )}
            </div>
            <button ref={closeRef} type="button" className="bv-panel__close" onClick={onClose}>
              <span className="sr-only">Fermer et revenir au calendrier</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <motion.div className="bv-panel__body" {...stagger(4)}>
            {load.status === 'loading' && (
              <div className="bv-panel__skeleton" aria-label="Opening gift" role="status">
                <span />
                <span />
                <span />
              </div>
            )}
            {load.status === 'empty' && <Notice title="This gift is still being prepared.">Come back later today.</Notice>}
            {load.status === 'error' && (
              <Notice
                title="This gift could not be opened."
                action={
                  <button type="button" className="bv-panel__retry" onClick={() => setAttempt((a) => a + 1)}>
                    Try again
                  </button>
                }
              >
                Check your connection and try again.
              </Notice>
            )}
            {load.status === 'ready' && (
              <DayBoundary key={`${day.n}-${attempt}`}>
                <load.Day day={day.n} />
              </DayBoundary>
            )}
          </motion.div>

          <nav className="bv-panel__nav" aria-label="Other opened gifts">
            {prev ? (
              <button type="button" onClick={() => onGo(prev)}>
                <span className="bv-panel__nav-dir">← Previous</span>
                <span className="bv-panel__nav-day">{dayDate(prev)}</span>
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button type="button" className="bv-panel__nav-next" onClick={() => onGo(next)}>
                <span className="bv-panel__nav-dir">Next →</span>
                <span className="bv-panel__nav-day">{dayDate(next)}</span>
              </button>
            )}
          </nav>
        </motion.div>
      </motion.div>
    </div>
  );
}
