import { type CSSProperties, memo, type ReactNode, useEffect, useMemo, useRef } from 'react';
import { rng } from '../scene/rand';
import { bough } from './frost';
import { startSky } from './sky';
import './waves.css';

/** Night sky, aurora, stars, snow and silk ribbons. The ribbons move only while `moving` is on. */
export const Sky = memo(function Sky({ moving }: { moving: boolean }) {
  const stars = useRef<HTMLCanvasElement>(null);
  const topLeft = useRef<HTMLCanvasElement>(null);
  const bottomRight = useRef<HTMLCanvasElement>(null);
  const layers = useRef<ReturnType<typeof startSky>[]>([]);
  useEffect(() => {
    const started = [
      startSky(stars.current!, 'stars'),
      startSky(topLeft.current!, 'tl'),
      startSky(bottomRight.current!, 'br'),
    ];
    layers.current = started;
    return () => {
      started.forEach((l) => l.stop());
      layers.current = [];
    };
  }, []);
  useEffect(() => {
    layers.current.forEach((l) => l.setMoving(moving));
  }, [moving]);
  return (
    <div className="bv-sky" aria-hidden="true">
      <div className="bv-sky__nebula bv-sky__nebula--a" />
      <div className="bv-sky__nebula bv-sky__nebula--b" />
      <div className="bv-sky__nebula bv-sky__nebula--c" />
      <div className="bv-aurora">
        <div className="bv-aurora__curtain" />
        <div className="bv-aurora__curtain bv-aurora__curtain--2" />
      </div>
      <canvas ref={stars} className="bv-sky__canvas" />
      <canvas ref={topLeft} className="bv-ribbons bv-ribbons--tl" />
      <canvas ref={bottomRight} className="bv-ribbons bv-ribbons--br" />
      {/* The rim of a great sphere rising past the right edge, lit from the upper left. */}
      <div className="bv-arc">
        <div className="bv-arc__rim" />
        <div className="bv-arc__flare" />
      </div>
      <div className="bv-sky__vignette" />
    </div>
  );
});

interface BoughSpec {
  seed: number;
  length: number;
  angle: number;
  x: number;
  y: number;
  scale?: number;
  bend?: number;
  needle?: number;
  delay: number;
}

function FrostBough({ spec, gradientId }: { spec: BoughSpec; gradientId: string }) {
  const b = useMemo(() => bough(spec.seed, spec.length, spec.bend ?? 0.12, spec.needle ?? 15), [spec]);
  const s = spec.scale ?? 1;
  const style = {
    left: spec.x + b.box.x * s,
    top: spec.y + b.box.y * s,
    width: b.box.w * s,
    height: b.box.h * s,
    transformOrigin: `${-b.box.x * s}px ${-b.box.y * s}px`,
    rotate: `${spec.angle}deg`,
    '--d': `${spec.delay}ms`,
  } as CSSProperties;
  return (
    <div className="bv-bough" style={style}>
      <svg viewBox={`${b.box.x} ${b.box.y} ${b.box.w} ${b.box.h}`}>
        <path d={b.stems} fill="none" stroke="#7a66c2" strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
        <path d={b.needles} fill="none" stroke={`url(#${gradientId})`} strokeWidth="1.25" strokeLinecap="round" />
        <path d={b.frost} fill="#fff2fd" opacity="0.7" />
      </svg>
    </div>
  );
}

const TOP_RIGHT: BoughSpec[] = [
  { seed: 11, length: 250, angle: 192, x: 30, y: 60, delay: 2350, needle: 12 },
  { seed: 7, length: 380, angle: 156, x: 20, y: -10, delay: 2150, needle: 14 },
  { seed: 23, length: 290, angle: 124, x: -40, y: -30, delay: 2250, needle: 13 },
];

const BOTTOM_LEFT: BoughSpec[] = [
  { seed: 31, length: 270, angle: -36, x: -30, y: 20, delay: 2400, needle: 13 },
  { seed: 5, length: 210, angle: -10, x: -20, y: -40, delay: 2500, needle: 11 },
  { seed: 47, length: 190, angle: -64, x: 40, y: 30, delay: 2450, needle: 11 },
];

function FrostCorner({ corner, specs }: { corner: 'tr' | 'bl'; specs: BoughSpec[] }) {
  const id = `bv-frost-${corner}`;
  return (
    <div className={`bv-frost bv-frost--${corner}`} aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="320">
            <stop offset="0" stopColor="#6f5bbd" />
            <stop offset="0.35" stopColor="#9a84e6" />
            <stop offset="0.7" stopColor="#c9b6ff" />
            <stop offset="1" stopColor="#f4e6ff" />
          </radialGradient>
        </defs>
      </svg>
      <div className="bv-frost__anchor">
        {specs.map((s) => (
          <FrostBough key={s.seed} spec={s} gradientId={id} />
        ))}
      </div>
    </div>
  );
}

export const Frost = memo(function Frost() {
  return (
    <>
      <FrostCorner corner="tr" specs={TOP_RIGHT} />
      <FrostCorner corner="bl" specs={BOTTOM_LEFT} />
    </>
  );
});

const HILL_BACK = 'M0 80C220 70 460 200 720 205C980 210 1220 70 1440 60V320H0Z';
const HILL_MID = 'M0 160C260 150 420 250 700 250C980 250 1180 150 1440 165V320H0Z';
const HILL_FRONT = 'M0 250C300 230 520 300 760 296C1000 292 1200 240 1440 246V320H0Z';
/** The crests alone, for the light that glides along them. */
const CREST_BACK = 'M0 80C220 70 460 200 720 205C980 210 1220 70 1440 60';
const CREST_MID = 'M0 160C260 150 420 250 700 250C980 250 1180 150 1440 165';
const CREST_FRONT = 'M0 250C300 230 520 300 760 296C1000 292 1200 240 1440 246';

interface StreakSpec {
  path: string;
  dur: number;
  begin: number;
  length: number;
  reverse?: boolean;
}

const STREAKS: StreakSpec[] = [
  { path: CREST_BACK, dur: 15, begin: 5.4, length: 190 },
  { path: CREST_MID, dur: 12, begin: 4.6, length: 235, reverse: true },
  { path: CREST_MID, dur: 12, begin: 10.8, length: 155, reverse: true },
  { path: CREST_FRONT, dur: 9, begin: 5, length: 280 },
  { path: CREST_FRONT, dur: 9, begin: 8.1, length: 165 },
  { path: CREST_FRONT, dur: 14, begin: 9.4, length: 210, reverse: true },
];

/**
 * A short line of light running along a crest, faded at both ends. It is the crest itself, painted with a narrow
 * gradient that slides across, so it bends exactly with the wave.
 */
function Streak({ id, path, dur, begin, length, reverse }: StreakSpec & { id: string }) {
  const timing = { dur: `${dur}s`, begin: `${begin}s`, repeatCount: 'indefinite' };
  // The gradient's left edge travels from just before the crest to just past it.
  const [from, to] = reverse ? [1440, -length] : [-length, 1440];
  return (
    <g opacity="0">
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={from} x2={from + length} y1="0" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.35" stopColor="#fff" />
        <stop offset="0.65" stopColor="#fff" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
        <animate attributeName="x1" {...timing} from={from} to={to} />
        <animate attributeName="x2" {...timing} from={from + length} to={to + length} />
      </linearGradient>
      <path d={path} fill="none" stroke={`url(#${id})`} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <animate attributeName="opacity" {...timing} values="0;1;1;0" keyTimes="0;0.12;0.85;1" />
    </g>
  );
}

/** A glowing ridge made of stacked strokes: same look as a blur filter, much cheaper to paint. */
function SoftRim({ d, width, opacity }: { d: string; width: number; opacity: number }) {
  return (
    <g fill="none" stroke="url(#bv-hill-rim)">
      {[
        [width + 12, 0.07],
        [width + 7, 0.12],
        [width + 2, 0.2],
        [width - 3, 0.35],
      ].map(([w, a]) => (
        <path key={w} d={d} strokeWidth={w} opacity={a * opacity} />
      ))}
    </g>
  );
}

/** One dune rolling in: its surf and a line of light racing along the crest as it lands. */
function Wave({ name, crest, children }: { name: 'back' | 'mid' | 'front'; crest: string; children: ReactNode }) {
  return (
    <g className={`bv-wave bv-wave--${name}`}>
      <g className="bv-wave__body">
        {children}
        <path className="bv-wave__flare" d={crest} pathLength={1} />
      </g>
    </g>
  );
}

/** Glowing snow dunes along the bottom, dusted with glitter, with light gliding along the crests while `moving`. */
export const Hills = memo(function Hills({ moving }: { moving: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    if (moving) el.unpauseAnimations();
    else el.pauseAnimations();
  }, [moving]);
  const dust = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: 70 }, () => ({
      x: r() * 1440,
      y: 120 + r() * 190,
      r: 0.6 + r() * 1.4,
      a: 0.25 + r() * 0.7,
    }));
  }, []);
  return (
    <div className="bv-hills" aria-hidden="true">
      <div className="bv-hills__horizon" />
      <svg ref={svg} viewBox="0 0 1440 320" preserveAspectRatio="none">
        <defs>
          <linearGradient id="bv-hill-back" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#8f7fdc" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#4e3f93" stopOpacity="0.6" />
            <stop offset="1" stopColor="#2a2258" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient id="bv-hill-mid" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#b3a2f2" />
            <stop offset="0.35" stopColor="#6d5cb8" />
            <stop offset="1" stopColor="#30285f" />
          </linearGradient>
          <linearGradient id="bv-hill-front" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#d6c8ff" />
            <stop offset="0.3" stopColor="#8676cf" />
            <stop offset="1" stopColor="#3b3172" />
          </linearGradient>
          <linearGradient id="bv-hill-rim" x1="0" x2="1">
            <stop offset="0" stopColor="#ffc3ea" stopOpacity="0.2" />
            <stop offset="0.3" stopColor="#ffd4f1" />
            <stop offset="0.55" stopColor="#c9b6ff" stopOpacity="0.6" />
            <stop offset="0.8" stopColor="#ffd9f3" />
            <stop offset="1" stopColor="#a8c4ff" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <Wave name="back" crest={CREST_BACK}>
          <path d={HILL_BACK} fill="url(#bv-hill-back)" />
          <SoftRim d={HILL_BACK} width={5} opacity={0.5} />
        </Wave>
        <Wave name="mid" crest={CREST_MID}>
          <path d={HILL_MID} fill="url(#bv-hill-mid)" />
          <SoftRim d={HILL_MID} width={7} opacity={0.8} />
          <path d={HILL_MID} fill="none" stroke="url(#bv-hill-rim)" strokeWidth="1.2" opacity="0.9" vectorEffect="non-scaling-stroke" />
        </Wave>
        <Wave name="front" crest={CREST_FRONT}>
          <path d={HILL_FRONT} fill="url(#bv-hill-front)" />
          <SoftRim d={HILL_FRONT} width={8} opacity={1} />
          <path d={HILL_FRONT} fill="none" stroke="#fff3fb" strokeWidth="1.2" opacity="0.85" vectorEffect="non-scaling-stroke" />
        </Wave>
        <g className="bv-hills__streaks">
          {STREAKS.map((spec, i) => (
            <Streak key={i} id={`bv-streak-${i}`} {...spec} />
          ))}
        </g>
        <g className="bv-hills__dust">
          {dust.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} opacity={p.a} />
          ))}
        </g>
      </svg>
    </div>
  );
});

/** The thin rounded frame around the calendar. */
export const Frame = memo(function Frame() {
  return (
    <div className="bv-frame" aria-hidden="true">
      <svg className="bv-frame__line">
        <rect pathLength="1" />
      </svg>
    </div>
  );
});
