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

/**
 * Falling snow and twinkling stars as small elements that only move or fade: the browser paints each one once
 * and never touches the sky behind them.
 */
export const Weather = memo(function Weather() {
  const { flakes, stars } = useMemo(() => {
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
    </div>
  );
});
