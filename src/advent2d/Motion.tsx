import { type CSSProperties, memo, type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './motion.css';
import { rng } from '../scene/rand';

const KEY = 'bb-advent-2026-motion';

/** The visitor's choice, remembered between visits. Until they make one, the system's motion setting decides. */
export function useMotionSetting(reduce: boolean) {
  const [choice, setChoice] = useState<boolean | null>(() => {
    try {
      const v = localStorage.getItem(KEY);
      return v === null ? null : v === 'on';
    } catch {
      return null;
    }
  });
  const motionOn = choice ?? !reduce;
  const toggle = useCallback(() => {
    setChoice(!motionOn);
    try {
      localStorage.setItem(KEY, motionOn ? 'off' : 'on');
    } catch {
      /* private mode: the session still remembers */
    }
  }, [motionOn]);
  return { motionOn, toggle };
}

/** Switching back on must not replay the entrance: jump every one-off animation to its end. */
export function useSkipReplay(scope: RefObject<HTMLElement | null>, motionOn: boolean) {
  const previous = useRef(motionOn);
  useLayoutEffect(() => {
    if (previous.current === motionOn) return;
    previous.current = motionOn;
    if (!motionOn) return;
    for (const a of scope.current?.getAnimations({ subtree: true }) ?? []) {
      if (a.effect?.getTiming().iterations !== Infinity) a.finish();
    }
  }, [scope, motionOn]);
}

export function MotionToggle({ on, onToggle }: { on: boolean; onToggle(): void }) {
  return (
    <button type="button" className="bv-motion" aria-pressed={on} onClick={onToggle}>
      <span className="bv-motion__label">Animations</span>
      <span className="bv-motion__track" aria-hidden="true">
        <span className="bv-motion__knob" />
      </span>
    </button>
  );
}

/** Shooting stars: where each one starts, the angle it falls at and how often it comes back. */
const SHOOTERS = [
  { left: '62%', top: '6%', angle: 154, cycle: 11, delay: 3 },
  { left: '30%', top: '3%', angle: 148, cycle: 17, delay: 9 },
  { left: '92%', top: '22%', angle: 160, cycle: 23, delay: 15 },
];

/**
 * Falling snow, twinkling stars, shooting stars and magic dust rising off the dunes, as small elements that only move or fade: the browser paints each one once
 * and never touches the sky behind them.
 */
export const Weather = memo(function Weather() {
  const { flakes, stars, motes } = useMemo(() => {
    const r = rng(1224);
    return {
      flakes: Array.from({ length: 28 }, (_, i) => {
        const duration = 11 + r() * 13;
        return {
          // Spread evenly, then jittered, so the snow never bunches up.
          left: `${((i + r()) / 28) * 100}%`,
          '--size': `${(3 + r() * 6).toFixed(1)}px`,
          '--drift': `${Math.round(-40 + r() * 100)}px`,
          '--alpha': (0.35 + r() * 0.55).toFixed(2),
          animationDuration: `${duration.toFixed(1)}s`,
          animationDelay: `-${(r() * duration).toFixed(1)}s`,
        } as CSSProperties;
      }),
      stars: Array.from({ length: 18 }, () => ({
        left: `${(r() * 100).toFixed(2)}%`,
        top: `${(r() * 92).toFixed(2)}%`,
        '--size': `${(3 + r() * 4).toFixed(1)}px`,
        animationDuration: `${(2.4 + r() * 3.4).toFixed(1)}s`,
        animationDelay: `-${(r() * 5).toFixed(1)}s`,
      })) as CSSProperties[],
      motes: Array.from({ length: 16 }, () => {
        const duration = 10 + r() * 9;
        return {
          left: `${(4 + r() * 92).toFixed(2)}%`,
          '--size': `${(2.5 + r() * 3.5).toFixed(1)}px`,
          '--drift': `${Math.round(-50 + r() * 100)}px`,
          animationDuration: `${duration.toFixed(1)}s`,
          animationDelay: `-${(r() * duration).toFixed(1)}s`,
        } as CSSProperties;
      }),
    };
  }, []);
  return (
    <div className="bv-weather" aria-hidden="true">
      {stars.map((style, i) => (
        <span key={`s${i}`} className="bv-twinkler" style={style} />
      ))}
      {flakes.map((style, i) => (
        <span key={`f${i}`} className="bv-flake" style={style} />
      ))}
      {motes.map((style, i) => (
        <span key={`m${i}`} className="bv-mote" style={style} />
      ))}
      {SHOOTERS.map((s, i) => (
        <span
          key={`x${i}`}
          className="bv-shooter"
          style={
            {
              left: s.left,
              top: s.top,
              rotate: `${s.angle}deg`,
              animationDuration: `${s.cycle}s`,
              animationDelay: `${s.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
});
