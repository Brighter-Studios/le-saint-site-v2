import { motion, useReducedMotion } from 'motion/react';
import { Component, type ComponentType, type ReactNode, useEffect, useRef, useState } from 'react';
import type { DayProps } from '../kit/api';
import { type CalendarDay, dayDate, WING_LABEL } from './calendar';
import { loadDay } from './loadDay';
import { wrappingFor } from './wrapping';

type Load = { status: 'loading' } | { status: 'ready'; Day: ComponentType<DayProps> } | { status: 'error' } | { status: 'empty' };

class DayBoundary extends Component<{ children: ReactNode; onRetry(): void }, { failed: boolean }> {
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

function Notice({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel__notice">
      <p className="panel__notice-title">{title}</p>
      <p>{children}</p>
      {action}
    </div>
  );
}

interface Props {
  day: CalendarDay;
  prev?: CalendarDay;
  next?: CalendarDay;
  onClose(): void;
  onGo(day: CalendarDay): void;
}

export function DayPanel({ day, prev, next, onClose, onGo }: Props) {
  const reduce = useReducedMotion();
  const w = wrappingFor(day.n);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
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
  }, [day, attempt]);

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

  const big = day.n === 25;

  return (
    <div className="panel-layer" role="presentation">
      <motion.div
        className="panel-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        layoutId={reduce ? undefined : `gift-${day.n}`}
        className={`panel${big ? ' panel--star' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
        style={{ borderRadius: 18, '--paper-wrap': w.paper, '--paper-motif': w.motif, '--paper-ribbon': w.ribbon } as React.CSSProperties}
        initial={reduce ? { opacity: 0 } : undefined}
        animate={reduce ? { opacity: 1 } : undefined}
        exit={reduce ? { opacity: 0 } : undefined}
        transition={{ type: 'spring', stiffness: 220, damping: 28, mass: 0.9 }}
      >
        <motion.div
          className="panel__inner"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: reduce ? 0 : 0.18, duration: 0.25 } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          <header className="panel__head">
            <div className="panel__ribbon" aria-hidden="true" />
            <div className="panel__head-row">
              <p className="panel__date">
                {big ? '25 décembre, de la part de Suiveurtag' : dayDate(day)}
                {day.wing && <span className={`panel__wing panel__wing--${day.wing}`}>{WING_LABEL[day.wing]}</span>}
              </p>
              <button ref={closeRef} type="button" className="panel__close" onClick={onClose}>
                <span className="sr-only">Fermer et revenir au chalet</span>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <h2 id="panel-title" className="panel__title">
              {day.title ?? (big ? 'Mon cadeau' : `Le cadeau du ${dayDate(day)}`)}
            </h2>
            {day.tags && day.tags.length > 0 && (
              <ul className="panel__tags">
                {day.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </header>

          <div className="panel__body">
            {load.status === 'loading' && (
              <div className="panel__skeleton" aria-label="Ouverture du cadeau" role="status">
                <span />
                <span />
                <span />
              </div>
            )}
            {load.status === 'empty' && (
              <Notice title="Ce cadeau est encore en préparation.">Repasse un peu plus tard dans la journée.</Notice>
            )}
            {load.status === 'error' && (
              <Notice
                title="Ce cadeau n'a pas pu s'ouvrir."
                action={
                  <button type="button" className="panel__retry" onClick={() => setAttempt((a) => a + 1)}>
                    Réessayer
                  </button>
                }
              >
                Vérifie ta connexion puis réessaie.
              </Notice>
            )}
            {load.status === 'ready' && (
              <DayBoundary key={`${day.n}-${attempt}`} onRetry={() => setAttempt((a) => a + 1)}>
                <load.Day day={day.n} />
              </DayBoundary>
            )}
          </div>

          <nav className="panel__nav" aria-label="Autres cadeaux ouverts">
            {prev ? (
              <button type="button" onClick={() => onGo(prev)}>
                <span className="panel__nav-dir">Cadeau précédent</span>
                <span className="panel__nav-day">{dayDate(prev)}</span>
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button type="button" className="panel__nav-next" onClick={() => onGo(next)}>
                <span className="panel__nav-dir">Cadeau suivant</span>
                <span className="panel__nav-day">{dayDate(next)}</span>
              </button>
            )}
          </nav>
        </motion.div>
      </motion.div>
    </div>
  );
}
