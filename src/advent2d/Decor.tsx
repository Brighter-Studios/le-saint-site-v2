import { type CSSProperties, memo, useEffect, useMemo, useRef } from 'react';
import { rng } from '../scene/rand';
import { bough } from './frost';
import { startSky } from './sky';
import { Sparkle } from './Sparkle';

/** Night sky, aurora, stars, snow and silk ribbons. */
export const Sky = memo(function Sky() {
  const stars = useRef<HTMLCanvasElement>(null);
  const topLeft = useRef<HTMLCanvasElement>(null);
  const bottomRight = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const stops = [
      startSky(stars.current!, 'stars'),
      startSky(topLeft.current!, 'tl'),
      startSky(bottomRight.current!, 'br'),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);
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

/** Glowing snow dunes along the bottom, dusted with glitter. */
export const Hills = memo(function Hills() {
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
      <svg viewBox="0 0 1440 320" preserveAspectRatio="none">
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
        <path d={HILL_BACK} fill="url(#bv-hill-back)" />
        <SoftRim d={HILL_BACK} width={5} opacity={0.5} />
        <path d={HILL_MID} fill="url(#bv-hill-mid)" />
        <SoftRim d={HILL_MID} width={7} opacity={0.8} />
        <path d={HILL_MID} fill="none" stroke="url(#bv-hill-rim)" strokeWidth="1.2" opacity="0.9" vectorEffect="non-scaling-stroke" />
        <path d={HILL_FRONT} fill="url(#bv-hill-front)" />
        <SoftRim d={HILL_FRONT} width={8} opacity={1} />
        <path d={HILL_FRONT} fill="none" stroke="#fff3fb" strokeWidth="1.2" opacity="0.85" vectorEffect="non-scaling-stroke" />
        <g className="bv-hills__dust">
          {dust.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} opacity={p.a} />
          ))}
        </g>
      </svg>
    </div>
  );
});

/** The thin rounded frame with a sparkle in each corner. */
export const Frame = memo(function Frame() {
  return (
    <div className="bv-frame" aria-hidden="true">
      <svg className="bv-frame__line">
        <rect pathLength="1" />
      </svg>
      {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
        <Sparkle key={c} size={26} className={`bv-frame__star bv-frame__star--${c}`} />
      ))}
    </div>
  );
});

/** A few large sparkles scattered over the sky, like in the key visuals. */
export const SkySparkles = memo(function SkySparkles() {
  const spots = [
    { x: '4%', y: '15%', s: 22, d: 0 },
    { x: '27%', y: '27%', s: 18, d: 1.4 },
    { x: '75.5%', y: '22%', s: 12, d: 2.2 },
    { x: '89%', y: '34%', s: 10, d: 0.7 },
    { x: '96%', y: '93%', s: 22, d: 1.9 },
    { x: '18%', y: '72%', s: 9, d: 3 },
    { x: '84%', y: '62%', s: 9, d: 2.6 },
  ];
  return (
    <div className="bv-sparkles" aria-hidden="true">
      {spots.map((p, i) => (
        <Sparkle
          key={i}
          size={p.s * 2.2}
          className="bv-sparkles__item"
          style={{ left: p.x, top: p.y, animationDelay: `${p.d}s` } as CSSProperties}
        />
      ))}
    </div>
  );
});
