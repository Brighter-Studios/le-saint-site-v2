import { motion, type Variants } from 'motion/react';
import { type CSSProperties, forwardRef, useEffect, useRef, useState } from 'react';
import { splitDuration } from '../advent/calendar';
import Counter from '../components/bits/Counter';
import chaletLg from './assets/chalet-placeholder.webp';
import chaletSm from './assets/chalet-placeholder-sm.webp';
import { CHALET_OPENS_AT, drawFrost, startSnow } from './chaletFx';
import { Sparkle } from './Sparkle';

const pad2 = { minDigits: 2, fontSize: '1em', fade: 0.25, intro: false } as const;

/** Warm lights of the picture, in percent of the 1920 × 960 image: they breathe on top of it. */
const LIGHTS = [
  { x: 42.2, y: 42.4, s: 7, hue: 'gold', d: 0 },
  { x: 70.6, y: 26.2, s: 9, hue: 'gold', d: 1.3 },
  { x: 75.9, y: 48.6, s: 6, hue: 'amber', d: 0.6 },
  { x: 74.6, y: 50.6, s: 4, hue: 'amber', d: 2.1 },
];

/** Glints on the snow, same coordinates. */
const GLINTS = [
  { x: 33, y: 78, s: 10, d: 0.4 },
  { x: 47, y: 71, s: 8, d: 2.6 },
  { x: 58.5, y: 86, s: 12, d: 1.2 },
  { x: 64, y: 74.5, s: 7, d: 3.4 },
  { x: 40.5, y: 91, s: 9, d: 4.1 },
  { x: 52, y: 64.5, s: 6, d: 1.9 },
];

/** Smoothed pointer for the camera, only while the chalet is on screen. */
function useCamera(cam: React.RefObject<HTMLDivElement | null>, active: boolean, still: boolean) {
  useEffect(() => {
    if (!active || still) return;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target.x = (e.clientX / innerWidth) * 2 - 1;
      target.y = (e.clientY / innerHeight) * 2 - 1;
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dx = target.x - cur.x;
      const dy = target.y - cur.y;
      if (Math.abs(dx) + Math.abs(dy) < 0.0006) return;
      cur.x += dx * 0.04;
      cur.y += dy * 0.04;
      cam.current?.style.setProperty('--cx', cur.x.toFixed(4));
      cam.current?.style.setProperty('--cy', cur.y.toFixed(4));
    };
    addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [cam, active, still]);
}

interface Props {
  active: boolean;
  still: boolean;
  now: number;
  variants: Variants;
  onBack: () => void;
  onEnter: () => void;
}

/** The section under the calendar: the chalet, waiting for its opening. */
export const Chalet = forwardRef<HTMLElement, Props>(function Chalet({ active, still, now, variants, onBack, onEnter }, ref) {
  const cam = useRef<HTMLDivElement>(null);
  const snow = useRef<HTMLCanvasElement>(null);
  const frost = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const [nudge, setNudge] = useState(0);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useCamera(cam, active, still);

  useEffect(() => (snow.current ? startSnow(snow.current, { still, isActive: () => activeRef.current }) : undefined), [still]);
  useEffect(() => {
    const el = frost.current;
    if (!el) return;
    let t = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(() => drawFrost(el), 120);
    });
    ro.observe(el);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, []);

  const left = CHALET_OPENS_AT - now;
  const open = left <= 0;
  const { d, h, m, s } = splitDuration(left);

  return (
    <motion.section
      ref={ref}
      id="chalet"
      className={`bv-chalet${active ? ' is-active' : ''}`}
      aria-labelledby="bv-chalet-title"
      tabIndex={-1}
      inert={!active}
      variants={variants}
      initial={false}
    >
      <div className="bv-chalet__view" aria-hidden="true">
        <div ref={cam} className="bv-chalet__cam">
          <div className="bv-chalet__drift">
            <img
              className="bv-chalet__img"
              src={chaletLg}
              srcSet={`${chaletSm} 1100w, ${chaletLg} 1920w`}
              sizes="max(100vw, 200vh)"
              alt=""
              decoding="async"
              draggable={false}
            />
            {LIGHTS.map((l, i) => (
              <span
                key={i}
                className={`bv-chalet__light bv-chalet__light--${l.hue}`}
                style={{ left: `${l.x}%`, top: `${l.y}%`, '--s': `${l.s}vmax`, animationDelay: `-${l.d}s` } as CSSProperties}
              />
            ))}
            {GLINTS.map((g, i) => (
              <Sparkle
                key={i}
                size={g.s * 2}
                halo={false}
                className="bv-chalet__glint"
                style={{ left: `${g.x}%`, top: `${g.y}%`, animationDelay: `-${g.d}s` } as CSSProperties}
              />
            ))}
          </div>
        </div>
        <div className="bv-chalet__mist">
          <span />
          <span />
        </div>
        <canvas ref={snow} className="bv-chalet__snow" />
        <div className="bv-chalet__grade" />
        <canvas ref={frost} className="bv-chalet__frost" />
        <div className="bv-chalet__rime" />
      </div>

      <button type="button" className="bv-chalet__back" onClick={onBack}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 14.5 12 8.5l6 6" />
        </svg>
        <span>Calendar</span>
      </button>

      <div className="bv-chalet__aside">
        <h2 id="bv-chalet-title" className="bv-chalet__title">
          The Chalet
        </h2>
        <p className="bv-chalet__lede">
          We're still stacking the wood and lighting the fire. The door opens on Saturday, December&nbsp;5, at midnight Paris time.
        </p>

        {open ? (
          <p className="bv-chalet__opened">The door is open</p>
        ) : (
          <div className="bv-chalet__clock" role="timer" aria-live="off">
            <span className="sr-only">{`Opens in ${d} days, ${h} hours and ${m} minutes`}</span>
            {(
              [
                [d, 'days'],
                [h, 'hours'],
                [m, 'min'],
                [s, 'sec'],
              ] as const
            ).map(([v, label]) => (
              <span key={label} className="bv-chalet__unit" aria-hidden="true">
                <span className="bv-chalet__num">
                  <Counter value={v} {...pad2} />
                </span>
                <span className="bv-chalet__label">{label}</span>
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          className={`bv-chalet__enter${open ? '' : ' is-locked'}${nudge ? (nudge % 2 ? ' is-nudge-a' : ' is-nudge-b') : ''}`}
          aria-disabled={!open}
          onClick={() => (open ? onEnter() : setNudge((n) => n + 1))}
        >
          <span className="bv-chalet__enter-ring">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h13M13 6.5 18.5 12 13 17.5" />
            </svg>
          </span>
          <span className="bv-chalet__enter-text">
            <span>Step inside</span>
            <small>{open ? 'The fire is lit' : 'From Saturday, December 5'}</small>
          </span>
        </button>
      </div>
    </motion.section>
  );
});
