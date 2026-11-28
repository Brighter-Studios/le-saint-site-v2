import { useEffect, useRef, useState } from 'react';
import BlurText from '../components/bits/BlurText';
import Counter from '../components/bits/Counter';
import { startFireSound } from '../scene/fireSound';
import { type CalendarDay, dayDate, splitDuration } from './calendar';

export function Sign() {
  return (
    <div className="sign">
      <div className="sign__ropes" aria-hidden="true" />
      <div className="sign__board">
        <h1 className="sign__title">
          <BlurText text="Le Chalet" animateBy="letters" delay={60} direction="top" trigger="load" className="sign__blur" />
        </h1>
        <p className="sign__sub">Un cadeau par jour jusqu'à Noël. Le 25, c'est moi qui offre.</p>
      </div>
    </div>
  );
}

const pad2 = { minDigits: 2, fontSize: '1em', fade: 0.25, intro: false } as const;

export function Countdown({ next, now, total, open }: { next?: CalendarDay; now: number; total: number; open: number }) {
  if (!next) {
    return (
      <div className="note">
        <p className="note__label">Joyeux Noël</p>
        <p className="note__big">Tous les cadeaux sont arrivés.</p>
      </div>
    );
  }
  const { d, h, m, s } = splitDuration(Date.parse(next.unlockAt) - now);
  const first = next.n === 1;
  return (
    <div className="note" role="timer" aria-live="off">
      <p className="note__label">{first ? 'Le chalet ouvre le 1er décembre' : `Prochain cadeau, le ${dayDate(next)}`}</p>
      <p className="note__clock" aria-label={`dans ${d} jours ${h} heures ${m} minutes`}>
        {d > 0 && (
          <span className="note__days">
            {d}
            <small>j</small>
          </span>
        )}
        <Counter value={h} {...pad2} />
        <span className="note__sep">:</span>
        <Counter value={m} {...pad2} />
        <span className="note__sep">:</span>
        <Counter value={s} {...pad2} />
      </p>
      <p className="note__count">
        {open} sur {total} arrivés
      </p>
    </div>
  );
}

export function SoundToggle() {
  const [on, setOn] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const toggle = () => {
    if (on) {
      stop.current?.();
      stop.current = null;
    } else {
      stop.current = startFireSound();
    }
    setOn(!on);
  };
  return (
    <button type="button" className="sound" aria-pressed={on} onClick={toggle}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M4 10v4h3l4 4V6L7 10H4z" fill="currentColor" />
        {on ? (
          <path d="M15 9a4 4 0 010 6M17.5 6.5a7.5 7.5 0 010 11" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </svg>
      {on ? 'Couper le feu' : 'Écouter le feu'}
    </button>
  );
}
