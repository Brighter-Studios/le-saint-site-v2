import { motion, useReducedMotion } from 'motion/react';
import { Component, type ComponentType, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type CalendarDay, dayDate, WING_LABEL } from '../advent/calendar';
import { loadDay } from '../advent/loadDay';
import type { DayProps } from '../kit/api';
import { Sparkle } from './Sparkle';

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
        <Notice title="Ce cadeau n'a pas pu s'afficher.">
          Recharge la page. Si ça persiste, le contenu du jour a un souci et je le corrige vite.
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
  onClose(): void;
  onGo(day: CalendarDay): void;
}

const ease = [0.23, 1, 0.32, 1] as const;

export function Panel({ day, prev, next, onClose, onGo }: Props) {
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
        className={`bv-panel${big ? ' bv-panel--star' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bv-panel-title"
        style={{ borderRadius: 26 }}
        initial={reduce ? { opacity: 0 } : undefined}
        animate={reduce ? { opacity: 1 } : undefined}
        exit={reduce ? { opacity: 0 } : undefined}
        transition={{ type: 'spring', stiffness: 190, damping: 26, mass: 0.9 }}
      >
        <motion.div className="bv-panel__inner" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: reduce ? 0 : 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
          <header className="bv-panel__head">
            <div className="bv-panel__sky" aria-hidden="true" />
            <motion.div className="bv-panel__mark" aria-hidden="true" {...stagger(0)}>
              <svg className="bv-panel__orbit" viewBox="0 0 200 100">
                <ellipse cx="100" cy="52" rx="94" ry="26" transform="rotate(-12 100 52)" pathLength={1} />
              </svg>
              <span className="bv-panel__num">{big ? '25' : String(day.n).padStart(2, '0')}</span>
              <Sparkle size={44} className="bv-panel__mark-star" flare />
            </motion.div>
            <div className="bv-panel__heading">
              <motion.p className="bv-panel__date" {...stagger(1)}>
                {big ? '25 décembre · de la part de Suiveurtag' : dayDate(day)}
                {day.wing && <span className={`bv-panel__wing bv-panel__wing--${day.wing}`}>{WING_LABEL[day.wing]}</span>}
              </motion.p>
              <motion.h2 id="bv-panel-title" className="bv-panel__title" {...stagger(2)}>
                {day.title ?? (big ? 'Mon cadeau' : `Le cadeau du ${dayDate(day)}`)}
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
              <div className="bv-panel__skeleton" aria-label="Ouverture du cadeau" role="status">
                <span />
                <span />
                <span />
              </div>
            )}
            {load.status === 'empty' && <Notice title="Ce cadeau est encore en préparation.">Repasse un peu plus tard dans la journée.</Notice>}
            {load.status === 'error' && (
              <Notice
                title="Ce cadeau n'a pas pu s'ouvrir."
                action={
                  <button type="button" className="bv-panel__retry" onClick={() => setAttempt((a) => a + 1)}>
                    Réessayer
                  </button>
                }
              >
                Vérifie ta connexion puis réessaie.
              </Notice>
            )}
            {load.status === 'ready' && (
              <DayBoundary key={`${day.n}-${attempt}`}>
                <load.Day day={day.n} />
              </DayBoundary>
            )}
          </motion.div>

          <nav className="bv-panel__nav" aria-label="Autres cadeaux ouverts">
            {prev ? (
              <button type="button" onClick={() => onGo(prev)}>
                <span className="bv-panel__nav-dir">← Précédent</span>
                <span className="bv-panel__nav-day">{dayDate(prev)}</span>
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button type="button" className="bv-panel__nav-next" onClick={() => onGo(next)}>
                <span className="bv-panel__nav-dir">Suivant →</span>
                <span className="bv-panel__nav-day">{dayDate(next)}</span>
              </button>
            )}
          </nav>
        </motion.div>
      </motion.div>
    </div>
  );
}
