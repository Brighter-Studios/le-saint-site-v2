import { useMemo, type ReactNode } from 'react';
import { rng } from './rand';
import { starPath } from './StarMark';

const TIERS = [
  { top: 70, bottom: 150, half: 52 },
  { top: 110, bottom: 210, half: 80 },
  { top: 160, bottom: 272, half: 108 },
  { top: 214, bottom: 338, half: 136 },
];

function tierPath({ top, bottom, half }: (typeof TIERS)[number]) {
  const cx = 160;
  const scallops = 5;
  let d = `M${cx} ${top} C${cx + half * 0.35} ${top + (bottom - top) * 0.45} ${cx + half * 0.8} ${bottom - 14} ${cx + half} ${bottom}`;
  for (let i = scallops; i > 0; i--) {
    const x0 = cx - half + ((2 * half) / scallops) * i;
    const x1 = cx - half + ((2 * half) / scallops) * (i - 1);
    d += ` Q${(x0 + x1) / 2} ${bottom + 12} ${x1} ${bottom}`;
  }
  d += ` C${cx - half * 0.8} ${bottom - 14} ${cx - half * 0.35} ${top + (bottom - top) * 0.45} ${cx} ${top}Z`;
  return d;
}

const LIGHT_COLORS = ['#ffd27a', '#ffb347', '#fff0c9', '#f3a6ee'];

/** The tree, its garland, ornaments and the Brighter star on top. `pile` renders at its foot. */
export function Tree({ pile }: { pile: ReactNode }) {
  const { lights, garlands, ornaments } = useMemo(() => {
    const r = rng(42);
    const garlands: string[] = [];
    const lights: { x: number; y: number; c: string; d: number }[] = [];
    TIERS.forEach((t, i) => {
      // A sagging garland across each tier, lit along its curve.
      const y0 = t.bottom - 26;
      const x0 = 160 - t.half * 0.82;
      const x1 = 160 + t.half * 0.82;
      const sag = 18 + i * 4;
      garlands.push(`M${x0} ${y0 - 10} Q160 ${y0 + sag} ${x1} ${y0 - 18}`);
      const n = 6 + i * 2;
      for (let k = 1; k < n; k++) {
        const u = k / n;
        const x = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * 160 + u ** 2 * x1;
        const y = (1 - u) ** 2 * (y0 - 10) + 2 * (1 - u) * u * (y0 + sag) + u ** 2 * (y0 - 18);
        lights.push({ x, y, c: LIGHT_COLORS[Math.floor(r() * LIGHT_COLORS.length)], d: r() * 3 });
      }
    });
    const ornaments = [
      { x: 132, y: 190, r: 8, c: '#a98be6' },
      { x: 200, y: 246, r: 9, c: '#d08a2e' },
      { x: 112, y: 300, r: 10, c: '#7e95f0' },
      { x: 236, y: 316, r: 9, c: '#a98be6' },
      { x: 176, y: 140, r: 7, c: '#d08a2e' },
      { x: 150, y: 262, r: 7, c: '#e9c3a0' },
    ];
    return { lights, garlands, ornaments };
  }, []);

  return (
    <div className="tree">
      <svg className="tree__art" viewBox="0 0 320 400" aria-hidden="true">
        <defs>
          <linearGradient id="needles" x1="0" x2="1" y1="0" y2="0.3">
            <stop offset="0" stopColor="var(--pine-light)" />
            <stop offset="0.55" stopColor="var(--pine)" />
            <stop offset="1" stopColor="var(--pine-deep)" />
          </linearGradient>
          <linearGradient id="treeStar" x1="0" x2="1">
            <stop offset="0" stopColor="var(--star-a)" />
            <stop offset="0.5" stopColor="var(--star-b)" />
            <stop offset="1" stopColor="var(--star-c)" />
          </linearGradient>
          <radialGradient id="starHalo">
            <stop offset="0" stopColor="#f3a6ee" stopOpacity="0.7" />
            <stop offset="0.4" stopColor="#a98be6" stopOpacity="0.25" />
            <stop offset="1" stopColor="#a98be6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bauble" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <filter id="lightBlur" x="-1" y="-1" width="3" height="3">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>
        <rect x="146" y="330" width="28" height="44" rx="3" fill="#3b2213" />
        {TIERS.map((t, i) => (
          <path key={i} d={tierPath(t)} fill="url(#needles)" />
        ))}
        {TIERS.map((t, i) => (
          <path key={`s${i}`} d={`M${160 - t.half * 0.9} ${t.bottom - 4} Q160 ${t.bottom + 6} ${160 + t.half * 0.9} ${t.bottom - 4}`} stroke="#0c261d" strokeOpacity="0.45" strokeWidth="5" fill="none" />
        ))}
        {garlands.map((d, i) => (
          <path key={i} d={d} stroke="#2a170d" strokeOpacity="0.55" strokeWidth="1.2" fill="none" />
        ))}
        {ornaments.map((o, i) => (
          <g key={i}>
            <line x1={o.x} y1={o.y - o.r - 6} x2={o.x} y2={o.y - o.r} stroke="#c9a46a" strokeWidth="1" />
            <circle cx={o.x} cy={o.y} r={o.r} fill={o.c} />
            <circle cx={o.x} cy={o.y} r={o.r} fill="url(#bauble)" />
          </g>
        ))}
        {lights.map((l, i) => (
          <g key={i} className="tree__light" style={{ animationDelay: `${l.d}s` }}>
            <circle cx={l.x} cy={l.y} r="5" fill={l.c} filter="url(#lightBlur)" opacity="0.8" />
            <circle cx={l.x} cy={l.y} r="2.2" fill={l.c} />
          </g>
        ))}
        <g className="tree__star" transform="translate(160 56)">
          <circle r="54" fill="url(#starHalo)" className="tree__star-halo" />
          <path d={starPath(26)} fill="url(#treeStar)" stroke="url(#treeStar)" strokeWidth="3" strokeLinejoin="round" />
        </g>
      </svg>
      <div className="tree__pile">{pile}</div>
    </div>
  );
}
