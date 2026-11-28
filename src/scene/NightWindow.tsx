import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useEffect, useMemo } from 'react';
import { rng } from './rand';
import { Snow } from './Snow';

function pines(seed: number, count: number, baseY: number, minH: number, maxH: number, width: number) {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = (i / count) * width + r() * (width / count) * 0.8 - 10;
    const h = minH + r() * (maxH - minH);
    const w = h * (0.34 + r() * 0.1);
    const y = baseY + r() * 6;
    // Three stacked tiers per tree.
    for (let t = 0; t < 3; t++) {
      const top = y - h + (t * h) / 3.6;
      const bot = y - (h * (2 - t)) / 5.2;
      const half = (w / 2) * (0.6 + t * 0.22);
      d += `M${x} ${top}L${x + half} ${bot}L${x - half} ${bot}Z`;
    }
  }
  return d;
}

/** The view outside: night sky, mountains, pines and falling snow, with light pointer parallax. */
export function NightWindow() {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 20 });
  const sy = useSpring(py, { stiffness: 60, damping: 20 });
  const far = useTransform(sx, (v) => v * 3);
  const mid = useTransform(sx, (v) => v * 7);
  const near = useTransform(sx, (v) => v * 13);
  const nearY = useTransform(sy, (v) => v * 4);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!matchMedia('(pointer: fine)').matches) return;
    const onMove = (e: PointerEvent) => {
      px.set((e.clientX / innerWidth - 0.5) * -2);
      py.set((e.clientY / innerHeight - 0.5) * -2);
    };
    addEventListener('pointermove', onMove, { passive: true });
    return () => removeEventListener('pointermove', onMove);
  }, [px, py]);

  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 70 }, () => ({ x: r() * 420 - 10, y: r() * 150, s: 0.3 + r() * 0.9, o: 0.3 + r() * 0.6 }));
  }, []);
  const farPines = useMemo(() => pines(3, 26, 236, 26, 44, 440), []);
  const nearPines = useMemo(() => pines(11, 12, 300, 70, 120, 460), []);

  return (
    <div className="window" aria-hidden="true">
      <div className="window__pane">
        <svg className="window__view" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#081428" />
              <stop offset="0.6" stopColor="#1a3360" />
              <stop offset="1" stopColor="#3b5a8a" />
            </linearGradient>
            <radialGradient id="moonGlow">
              <stop offset="0" stopColor="#fff6e0" stopOpacity="0.55" />
              <stop offset="1" stopColor="#fff6e0" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="snowGround" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#bcd2ea" />
              <stop offset="1" stopColor="#7f9cc2" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#sky)" />
          {stars.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity={s.o} className="window__star" style={{ animationDelay: `${(i % 9) * 0.7}s` }} />
          ))}
          <circle cx="312" cy="62" r="60" fill="url(#moonGlow)" />
          <circle cx="312" cy="62" r="15" fill="#fbf1d8" />
          <motion.path style={{ x: far }} d="M-20 230 L40 150 L80 190 L130 120 L190 200 L240 140 L300 210 L350 160 L420 220 V300 H-20Z" fill="#2c4673" />
          <motion.path style={{ x: far }} d="M110 136 L130 120 L150 146 L138 142 L128 150 Z M228 152 L240 140 L254 158 Z" fill="#c9daf0" opacity="0.8" />
          <motion.path style={{ x: mid }} d={farPines} fill="#1b2f52" />
          <motion.path style={{ x: mid }} d="M-20 240 Q100 222 210 238 T420 232 V300 H-20Z" fill="url(#snowGround)" />
          <motion.g style={{ x: near, y: nearY }}>
            <path d={nearPines} fill="#0f1f3b" />
            <path d="M-30 288 Q120 268 240 284 T440 278 V320 H-30Z" fill="#dfeaf6" />
          </motion.g>
        </svg>
        <Snow className="window__snow" />
        <div className="window__frost" />
      </div>
      <div className="window__mullion window__mullion--v" />
      <div className="window__mullion window__mullion--h" />
      <div className="window__sill">
        <div className="window__sill-snow" />
      </div>
    </div>
  );
}
