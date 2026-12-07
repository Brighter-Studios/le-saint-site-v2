/*
 * Charleville mézière, as the group knows it: made-up borders, real grudges.
 * Drawn like a printed atlas sheet: shaded relief and sea depths painted once (mapRelief.ts), then coasts, borders,
 * roads and names in vector on top. The sheet can be dragged, pinched and zoomed.
 */
import './carteMap.css';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import {
  BORDERS,
  CHECKPOINT,
  COAST_D,
  FRAME,
  H,
  LAKE_D,
  LAT_SPAN,
  LAT_TOP,
  LON_LEFT,
  LON_SPAN,
  MEUSE_LABEL,
  NEIGHBOURS,
  NORTH_EXTENSION,
  PINS,
  PORT,
  REGIONS,
  RIVERS,
  ROADS,
  VIPE_AT,
  W,
  at,
  blocks,
  dms,
  hash,

  latAt,
  lonAt,
  roughen,
  seeded,
  smooth,
  toD,
  xOfLon,
  yOfLat,
  type Kind,
  type P,
  type Pin,
} from './mapData';
import { reliefImages } from './mapRelief';

const INK = '#2b2420';
const RED = '#a3241c';
const PAPER = '#f1e9d6';
const WATER_INK = '#3f6274';

/* ---------- symbols ---------- */

function MapSymbol({ kind, hostile, ink = hostile ? RED : INK }: { kind: Kind; hostile?: boolean; ink?: string }) {
  switch (kind) {
    case 'capital':
      return (
        <g>
          <circle r="8" fill={PAPER} stroke={ink} strokeWidth="1.8" />
          <circle r="3.6" fill={ink} />
        </g>
      );
    case 'town':
      return <circle r="5.5" fill={ink} stroke={PAPER} strokeWidth="1.5" />;
    case 'village':
      return <circle r="4.6" fill={PAPER} stroke={ink} strokeWidth="1.7" />;
    case 'camp':
      return (
        <g>
          <path d="M-8,6 L0,-8 L8,6Z" fill={ink} stroke={PAPER} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-2.2,6 L0,1.5 L2.2,6Z" fill={PAPER} />
        </g>
      );
    case 'restricted':
      return (
        <g>
          <rect x="-6.5" y="-6.5" width="13" height="13" fill={PAPER} stroke={RED} strokeWidth="1.8" />
          <path d="M-3.5,-3.5 L3.5,3.5 M3.5,-3.5 L-3.5,3.5" stroke={RED} strokeWidth="1.6" />
        </g>
      );
    case 'bunker':
      return (
        <g>
          <rect x="-6.5" y="-6.5" width="13" height="13" fill={PAPER} stroke={ink} strokeWidth="1.7" />
          <rect x="-2.8" y="-2.8" width="5.6" height="5.6" fill={ink} />
        </g>
      );
    case 'crater':
      return (
        <g stroke={ink} strokeWidth="1.2">
          <circle r="6" fill={PAPER} strokeWidth="1.4" />
          <circle r="1.6" fill={ink} stroke="none" />
          <path d={Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `M${(Math.cos(a) * 7.5).toFixed(1)},${(Math.sin(a) * 7.5).toFixed(1)}L${(Math.cos(a) * 11).toFixed(1)},${(Math.sin(a) * 11).toFixed(1)}`; }).join('')} />
        </g>
      );
    case 'ruins':
      return (
        <g fill="none" stroke={ink} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M-8,7 V-3 H-5 V-7 H-2 V-3 H1 V-1 M4,1 V-3 H8 V7 Z" fill={PAPER} />
          <path d="M1,-1 L2.5,1.5 L4,1" />
          <path d="M-10,7 H10" />
        </g>
      );
    case 'kingdom':
      return <Citadel />;
    case 'manor':
      return (
        <g>
          <path d="M-8,7 V-1 L0,-8 L8,-1 V7Z" fill={ink} stroke={PAPER} strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="-1.8" y="2" width="3.6" height="5" fill={PAPER} />
        </g>
      );
  }
}

/* ---------- little scenes ---------- */

function Smoke({ x, y, seed }: { x: number; y: number; seed: number }) {
  const r = seeded(seed);
  return (
    <g className="m-smoke" filter="url(#m-soft)">
      {Array.from({ length: 6 }, (_, i) => (
        <circle key={i} cx={x + (r() - 0.5) * 14} cy={y} r={9 * (0.7 + r() * 0.6)} fill="#5c544d" style={{ animationDelay: `${-(i / 6) * 5}s`, animationDuration: `${4.6 + r() * 1.8}s` }} />
      ))}
    </g>
  );
}

/** Water lines along every shore, the way engraved maps draw them: one mask, painted through once. */
function Ripples() {
  const lines: [number, string][] = [
    [26, '#3a3a3a'],
    [18, '#6a6a6a'],
    [11.5, '#a0a0a0'],
    [5.5, '#e0e0e0'],
  ];
  return (
    <>
      <mask id="m-ripples" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
        <rect width={W} height={H} fill="#000" />
        {lines.map(([d, c]) => (
          <g key={d} fill="none" strokeLinejoin="round">
            <path d={COAST_D} stroke={c} strokeWidth={d * 2 + 0.9} />
            <path d={COAST_D} stroke="#000" strokeWidth={d * 2 - 0.9} />
          </g>
        ))}
        <path d={COAST_D} fill="#000" />
      </mask>
      <rect width={W} height={H} fill={WATER_INK} opacity="0.7" mask="url(#m-ripples)" />
    </>
  );
}

function Graticule() {
  const lines: ReactNode[] = [];
  const labels: ReactNode[] = [];
  const latMin = LAT_TOP - LAT_SPAN;
  for (let m = Math.ceil(latMin * 20); m <= Math.floor(LAT_TOP * 20); m++) {
    const lat = m / 20;
    const y = yOfLat(lat);
    lines.push(<path key={`la${m}`} d={`M${FRAME},${y.toFixed(1)}H${W - FRAME}`} />);
    labels.push(
      <text key={`ta${m}`} x={FRAME + 6} y={y - 4} className="bv-map__grid">
        {dms(lat + 1e-9)}
      </text>,
    );
  }
  for (let m = Math.ceil(LON_LEFT * 20); m <= Math.floor((LON_LEFT + LON_SPAN) * 20); m++) {
    const lon = m / 20;
    const x = xOfLon(lon);
    lines.push(<path key={`lo${m}`} d={`M${x.toFixed(1)},${FRAME}V${H - FRAME}`} />);
    labels.push(
      <text key={`to${m}`} x={x + 4} y={FRAME + 14} className="bv-map__grid">
        {dms(lon + 1e-9)}
      </text>,
    );
  }
  return (
    <>
      <g stroke={WATER_INK} strokeOpacity="0.32" strokeWidth="0.7" fill="none">
        {lines}
      </g>
      <g>{labels}</g>
    </>
  );
}

/** The neatline: double rule with the minutes of arc in alternating bars. */
function Frame() {
  const bars: ReactNode[] = [];
  const latMin = LAT_TOP - LAT_SPAN;
  for (let m = Math.floor(latMin * 60); m <= Math.ceil(LAT_TOP * 60); m++) {
    if (m % 2) continue;
    const y0 = Math.max(12, yOfLat((m + 1) / 60));
    const y1 = Math.min(H - 12, yOfLat(m / 60));
    if (y1 <= y0) continue;
    bars.push(<rect key={`l${m}`} x="12" y={y0} width="8" height={y1 - y0} />, <rect key={`r${m}`} x={W - 20} y={y0} width="8" height={y1 - y0} />);
  }
  for (let m = Math.floor(LON_LEFT * 60); m <= Math.ceil((LON_LEFT + LON_SPAN) * 60); m++) {
    if (m % 2) continue;
    const x0 = Math.max(12, xOfLon(m / 60));
    const x1 = Math.min(W - 12, xOfLon((m + 1) / 60));
    if (x1 <= x0) continue;
    bars.push(<rect key={`t${m}`} x={x0} y="12" width={x1 - x0} height="8" />, <rect key={`b${m}`} x={x0} y={H - 20} width={x1 - x0} height="8" />);
  }
  return (
    <g>
      <path d={`M0,0H${W}V${H}H0Z M${FRAME},${FRAME}V${H - FRAME}H${W - FRAME}V${FRAME}Z`} fill={PAPER} fillRule="evenodd" />
      <g fill={INK}>{bars}</g>
      <rect x="12" y="12" width={W - 24} height={H - 24} fill="none" stroke={INK} strokeWidth="1" />
      <rect x="20" y="20" width={W - 40} height={H - 40} fill="none" stroke={INK} strokeWidth="1" />
      <rect x="7" y="7" width={W - 14} height={H - 14} fill="none" stroke={INK} strokeWidth="1.8" />
    </g>
  );
}

function Compass() {
  const point = (len: number, wd: number, rot: number) => (
    <g key={rot} transform={`rotate(${rot})`}>
      <path d={`M0,${-len} L${wd},0 L0,0Z`} fill={PAPER} stroke={INK} strokeWidth="0.8" strokeLinejoin="round" />
      <path d={`M0,${-len} L${-wd},0 L0,0Z`} fill={INK} stroke={INK} strokeWidth="0.8" strokeLinejoin="round" />
    </g>
  );
  return (
    <g transform={`translate(${W - 120} 140)`}>
      <circle r="62" fill="none" stroke={INK} strokeWidth="0.9" />
      <circle r="55" fill="none" stroke={INK} strokeWidth="0.5" />
      <g stroke={INK}>
        {Array.from({ length: 72 }, (_, i) => (
          <path key={i} d={`M0,-55V${i % 9 === 0 ? -64 : i % 3 === 0 ? -60 : -58}`} strokeWidth={i % 9 === 0 ? 1 : 0.5} transform={`rotate(${i * 5})`} />
        ))}
      </g>
      {[45, 135, 225, 315].map((r) => point(32, 6, r))}
      {[0, 90, 180, 270].map((r) => point(52, 8, r))}
      <circle r="3" fill={PAPER} stroke={INK} strokeWidth="0.8" />
      <text y="-70" textAnchor="middle" className="bv-map__compass">
        N
      </text>
    </g>
  );
}

function Cartouche() {
  const x = W - 432;
  const y = H - 178;
  const w = 392;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height="138" fill="#f6f0e1" stroke={INK} strokeWidth="1.4" />
      <rect x="5" y="5" width={w - 10} height="128" fill="none" stroke={INK} strokeWidth="0.6" />
      <text x={w / 2} y="27" textAnchor="middle" className="bv-map__c-kicker">
        CARTE POLITIQUE
      </text>
      <text x={w / 2} y="62" textAnchor="middle" className="bv-map__c-title">
        Charleville Mézière
      </text>
      <text x={w / 2} y="83" textAnchor="middle" className="bv-map__c-sub">
        et territoires limitrophes
      </text>
      <g transform="translate(40 106)">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={i * 40} y="0" width="40" height="5" fill={i % 2 ? PAPER : INK} stroke={INK} strokeWidth="0.7" />
        ))}
        {['0', '1', '2', '3', '4'].map((t, i) => (
          <text key={t} x={i * 40} y="-4" textAnchor="middle" className="bv-map__c-scale">
            {t}
          </text>
        ))}
        <text x="172" y="6" className="bv-map__c-scale is-it">
          lieues, à peu près
        </text>
      </g>
      <text x={w / 2} y="128" textAnchor="middle" className="bv-map__c-foot">
        Frontières non reconnues par les parties · édition de décembre 2026
      </text>
    </g>
  );
}

/* ---------- Faster: snow and the megalopolis ---------- */

const FASTER = PINS[1].pos;
const FASTER_REGION = REGIONS.find((r) => r.id === 'faster')!;

/** A planned capital: a street grid cut by radial boulevards and a ring road, denser and taller towards the palace. */
function megacity(cx: number, cy: number, seed: number) {
  const rnd = seeded(seed);
  const angle = 0.08;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const cell = 7;
  const R = 172;
  const RING = 112;
  const spokes = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + 0.2);
  const zones = { low: '', mid: '', core: '' };
  const towers: { x: number; y: number; w: number; h: number }[] = [];
  const windows: P[] = [];
  const n = Math.ceil(R / cell) + 1;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      if (i % 5 === 0 || j % 5 === 0) continue;
      const u = i * cell;
      const v = j * cell;
      const d = Math.hypot(u, v);
      const edge = R * (0.72 + hash(i * 3.1 + seed, j * 1.7) * 0.36);
      if (d > edge || d < 13) continue;
      if (Math.abs(d - RING) < 6) continue;
      const a = Math.atan2(v, u);
      if (d > 30 && spokes.some((sp) => Math.abs(Math.sin(a - sp)) * d < 4.2 && Math.cos(a - sp) > 0)) continue;
      const t = d / R;
      if (rnd() < t * t * 0.7) continue;
      const zone = d < 52 ? 'core' : d < RING ? 'mid' : 'low';
      const fillK = zone === 'core' ? 0.86 : zone === 'mid' ? 0.72 : 0.58;
      const bw = cell * (fillK + rnd() * 0.12);
      const bh = cell * (fillK - 0.04 + rnd() * 0.12);
      const pts: P[] = [[u, v], [u + bw, v], [u + bw, v + bh], [u, v + bh]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
      zones[zone] += toD(pts);
      const mx = cx + (u + bw / 2) * c - (v + bh / 2) * s;
      const my = cy + (u + bw / 2) * s + (v + bh / 2) * c;
      if (zone === 'core' && rnd() < 0.35) towers.push({ x: mx, y: my, w: bw * 0.5, h: bh * 0.5 });
      if (zone !== 'low' && rnd() < (zone === 'core' ? 0.5 : 0.16)) windows.push([mx + (rnd() - 0.5) * bw * 0.5, my + (rnd() - 0.5) * bh * 0.5]);
    }
  }
  const ring = toD(roughen(Array.from({ length: 28 }, (_, k) => [cx + Math.cos((k / 28) * Math.PI * 2) * RING, cy + Math.sin((k / 28) * Math.PI * 2) * RING * 0.97] as P), 0.04, 2));
  const boulevards = spokes.map((sp) => `M${(cx + Math.cos(sp) * 18).toFixed(1)},${(cy + Math.sin(sp) * 18).toFixed(1)}L${(cx + Math.cos(sp) * R * 0.95).toFixed(1)},${(cy + Math.sin(sp) * R * 0.95).toFixed(1)}`).join('');
  return { ...zones, towers, windows, ring, boulevards, R };
}

const BEAMS = [
  { at: [-30, -22] as P, from: -150, to: -40, dur: 7.5, delay: 0 },
  { at: [34, 10] as P, from: -20, to: 90, dur: 9, delay: -3 },
  { at: [-18, 30] as P, from: 100, to: 210, dur: 8.2, delay: -5 },
];

function Megalopolis() {
  const city = useMemo(() => megacity(FASTER[0], FASTER[1], 41), []);
  const [cx, cy] = FASTER;
  const zone = useMemo(() => toD(roughen(Array.from({ length: 16 }, (_, k) => [cx + Math.cos((k / 16) * Math.PI * 2) * (city.R + 22), cy + Math.sin((k / 16) * Math.PI * 2) * (city.R + 16)] as P), 0.05, 3)), [city.R, cx, cy]);
  const rnd = seeded(77);
  return (
    <g className="m-faster">
      {/* The glow the city throws on the snow, breathing. */}
      <circle cx={cx} cy={cy} r={city.R * 1.55} fill="url(#g-faster-glow)" className="m-faster-glow" />
      <circle cx={cx} cy={cy} r={city.R * 0.9} fill="#3a0806" opacity="0.18" filter="url(#m-smog)" />

      <path d={city.low} fill="#5b2420" opacity="0.62" />
      <path d={city.mid} fill="#3e1310" opacity="0.82" />
      <path d={city.core} fill="#1e0807" opacity="0.94" />
      {city.towers.map((t, i) => (
        <rect key={i} x={t.x - t.w / 2} y={t.y - t.h / 2} width={t.w} height={t.h} fill="#ff3b2a" opacity="0.55" />
      ))}

      {/* Ring road and boulevards, lit in sodium red. */}
      <g fill="none" strokeLinecap="round">
        <path d={city.ring} stroke="#1e0807" strokeWidth="5" />
        <path d={city.ring} stroke="#e0402c" strokeWidth="1.6" strokeDasharray="10 5" className="m-flow" />
        <path d={city.boulevards} stroke="#c8281c" strokeWidth="1.3" opacity="0.85" />
      </g>

      {/* Windows that never go dark. */}
      <g fill="#ff4a32">
        {city.windows.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.15} className="m-window" style={{ animationDelay: `${-rnd() * 6}s`, animationDuration: `${3 + rnd() * 5}s` }} />
        ))}
      </g>

      {/* Searchlights sweeping the city. */}
      {BEAMS.map((b, i) => (
        <g key={i} transform={`translate(${cx + b.at[0]} ${cy + b.at[1]})`}>
          <g className="m-beam" style={{ '--a0': `${b.from}deg`, '--a1': `${b.to}deg`, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` } as CSSProperties}>
            <path d="M0,0 L230,-30 Q240,0 230,30 Z" fill="url(#g-beam)" />
          </g>
          <circle r="2.6" fill="#ffd9d0" stroke="#b3140c" strokeWidth="1" />
        </g>
      ))}

      {/* Aircraft warning lights on the tallest towers. */}
      {city.towers.slice(0, 7).map((t, i) => (
        <g key={i} className="m-beacon" style={{ animationDelay: `${-i * 0.37}s` }}>
          <circle cx={t.x} cy={t.y} r="5" fill="#ff2a1a" opacity="0.35" filter="url(#m-soft)" />
          <circle cx={t.x} cy={t.y} r="1.8" fill="#ff3020" />
        </g>
      ))}

      {/* The control perimeter. */}
      <path id="m-faster-zone" d={zone} fill="none" stroke={RED} strokeWidth="1.4" strokeDasharray="3 4" opacity="0.9" />
      <text className="bv-map__note is-small" fill={RED}>
        <textPath href="#m-faster-zone" startOffset="56%">
          périmètre de contrôle · couvre-feu permanent · surveillance totale
        </textPath>
      </text>
    </g>
  );
}

/** Snow falling over Faster, kept inside its border. */
function Snowfall() {
  const flakes = useMemo(() => {
    const r = seeded(91);
    const xs = FASTER_REGION.pts.map((p) => p[0]);
    const ys = FASTER_REGION.pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return Array.from({ length: 170 }, () => ({ x: x0 + r() * (x1 - x0), y: y0 - 40 + r() * (y1 - y0), s: 0.9 + r() * 1.6, d: 6 + r() * 7, l: -r() * 13, w: (r() - 0.5) * 30 }));
  }, []);
  return (
    <g clipPath="url(#m-r-faster)">
      <g clipPath="url(#m-coast)">
        {flakes.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r={f.s} className="m-flake" style={{ animationDuration: `${f.d}s`, animationDelay: `${f.l}s`, '--w': `${f.w}px` } as CSSProperties} />
        ))}
      </g>
    </g>
  );
}

/* ---------- Brighter: the city of light, in the house style ---------- */

/** The Brighter four-point star (same shape as the site's sparkle). Kept here so the map chunk stays self-contained. */
function starPath(r: number, pinch: number) {
  const k = r * pinch;
  return `M0 ${-r} Q${k} ${-k} ${r} 0 Q${k} ${k} 0 ${r} Q${-k} ${k} ${-r} 0 Q${-k} ${-k} 0 ${-r}Z`;
}

const BRIGHTER = PINS[0].pos;
const BRIGHTER_REGION = REGIONS.find((r) => r.id === 'brighter')!;
const NEBULA = [
  { x: -46, y: -18, rx: 150, ry: 88, g: 'g-br-rose', rot: -18 },
  { x: 52, y: 22, rx: 140, ry: 96, g: 'g-br-violet', rot: 24 },
  { x: 6, y: 58, rx: 120, ry: 70, g: 'g-br-peri', rot: -6 },
  { x: -10, y: -64, rx: 96, ry: 60, g: 'g-br-peri', rot: 12 },
];

/** The nebula that turns slowly over the capital, and its pearl heart. Drawn under the streets. */
function BrighterAura() {
  const [cx, cy] = BRIGHTER;
  return (
    <g className="m-brighter" pointerEvents="none">
      <g transform={`translate(${cx} ${cy})`}>
        <g className="m-br-turn">
          {NEBULA.map((n, i) => (
            <g key={i} transform={`rotate(${n.rot} ${n.x} ${n.y})`}>
              <ellipse cx={n.x} cy={n.y} rx={n.rx} ry={n.ry} fill={`url(#${n.g})`} className="m-br-breathe" style={{ animationDelay: `${-i * 1.7}s` }} />
            </g>
          ))}
        </g>
        <circle r="78" fill="url(#g-br-heart)" className="m-br-heart" />
      </g>
    </g>
  );
}

/** Lit windows, four-point sparkles across the land and motes of light rising from the city. Drawn over the streets. */
function BrighterMagic() {
  const [cx, cy] = BRIGHTER;
  const m = useMemo(() => {
    const r = seeded(512);
    const xs = BRIGHTER_REGION.pts.map((p) => p[0]);
    const ys = BRIGHTER_REGION.pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const lights = Array.from({ length: 46 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 58;
      return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8, s: 0.9 + r() * 0.9, d: 2.5 + r() * 4, l: -r() * 6 };
    });
    const stars = Array.from({ length: 30 }, (_, i) => {
      const near = i < 12;
      const a = r() * Math.PI * 2;
      const d = 20 + r() * 80;
      return {
        x: near ? cx + Math.cos(a) * d : x0 + r() * (x1 - x0),
        y: near ? cy + Math.sin(a) * d * 0.75 : y0 + r() * (y1 - y0),
        s: near ? 7 + r() * 9 : 4 + r() * 7,
        d: 2.6 + r() * 3.4,
        l: -r() * 6,
      };
    });
    const motes = Array.from({ length: 64 }, () => ({
      x: cx + (r() - 0.5) * 170,
      y: cy + 30 + (r() - 0.5) * 90,
      s: 1 + r() * 1.8,
      d: 6 + r() * 7,
      l: -r() * 13,
      w: (r() - 0.5) * 50,
      c: r() < 0.5 ? '#fbefff' : r() < 0.5 ? '#ffc6ea' : '#d6dcff',
    }));
    return { lights, stars, motes };
  }, [cx, cy]);
  return (
    <g className="m-brighter" pointerEvents="none">
      <g fill="#fff6ff" stroke="#8f6cff" strokeWidth="0.5">
        {m.lights.map((w, i) => (
          <circle key={i} cx={w.x} cy={w.y} r={w.s} className="m-br-light" style={{ animationDuration: `${w.d}s`, animationDelay: `${w.l}s` }} />
        ))}
      </g>
      <g clipPath="url(#m-r-brighter)">
        <g clipPath="url(#m-coast)">
          {m.motes.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={f.s} fill={f.c} stroke="#a585ff" strokeWidth="0.4" className="m-br-mote" style={{ animationDuration: `${f.d}s`, animationDelay: `${f.l}s`, '--w': `${f.w}px` } as CSSProperties} />
          ))}
          {m.stars.map((t, i) => (
            <g key={i} transform={`translate(${t.x.toFixed(1)} ${t.y.toFixed(1)})`}>
              <g className="m-br-star" style={{ animationDuration: `${t.d}s`, animationDelay: `${t.l}s` }}>
                <circle r={t.s * 1.6} fill="url(#g-br-halo)" />
                <path d={starPath(t.s, 0.12)} fill="url(#g-br-star)" />
                <path d={starPath(t.s * 0.45, 0.2)} fill="#fff" />
              </g>
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}

/* ---------- Leo kingdom: a fallen citadel ---------- */

const LEO = PINS[7].pos;
const LEO_INK = '#86693f';
const GOLD = '#d9a63a';

/** Tiered elevation: the lower gate still stands, but the royal keep has lost its roof. */
function Citadel() {
  const silhouette = 'M-39,15v-23h4v-5h4v5h5v-15h3v-4h3v4h4v-4h3v4h3v25h3v-26l4 4 3-10 4 5 3-3 3 8v22h5v-13l4-4 3 5 3-7 5 7v7h6v-4l4 5v18Z';
  return (
    <g className="m-leo-citadel" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <circle r="42" cy="-7" fill="url(#g-leo-glow)" className="m-leo-glow" />
      <path d="M-50,18-38,10H37l15 8-11 7h-80Z" fill="#b39a69" fillOpacity=".56" stroke={LEO_INK} strokeWidth="1.1" />
      <path d="M-44 20h15l4 3h54l4-3h12M-19 19l-4 9m45-9 5 9" fill="none" stroke={LEO_INK} strokeWidth=".85" />
      <path d={silhouette} transform="translate(3 2)" fill="#6a5139" stroke={INK} strokeWidth="1.6" />
      <path d={silhouette} fill="#e4d3a8" stroke={INK} strokeWidth="1.4" />
      <path d="M-26-23h3v-4h3v4h4v-4h3v4h3v25h-16Zm36 6v26H-7v-33l4 4 3-10 4 5 3-3Z" fill="#f3e7cb" stroke={INK} strokeWidth=".8" />
      <path d="M-19,-26 V-46" stroke={INK} strokeWidth="1.3" />
      <circle cx="-19" cy="-46" r="1.3" fill={GOLD} stroke={INK} strokeWidth=".7" />
      <g className="m-leo-flag">
        <path d="M-19-45q6-2 17 1l-4 3 4 3-7 1 4 2-14-1Z" fill={GOLD} stroke={INK} strokeWidth=".8" />
        <path d="m-15-39 1-3 2 1 2-1 1 3-3 2Z" fill={INK} />
      </g>
      <path d="M-30 15V8q0-3 3-4 3 1 3 4v7M-6 15V6q0-4 6-7 6 3 6 7v9Zm28-28v5h2v-5ZM-19-18v5h2v-5ZM-19-7v5h2v-5ZM-1-18v6h2v-6Zm-4 11v4h2v-4Zm9 0v4h2v-4Z" fill={INK} />
      <path d="M-8 15V6q0-6 8-9 8 3 8 9v9m-11-3v-6m3 6V3m3 9V6" fill="none" stroke={LEO_INK} strokeWidth="1" />
      <path d="M-38 2h10m-9 4h6m-7 4h6m8-18h12m-12 8h13m-13 9h11m-2-9v3m-7 3v3m11-6 5-1m18-15h7m-5 5h9m-11 5h14m-12 6h13m-11 4h11m-8-4v4m-5-10v4m-17-24 2 7-3 4m30 3-2 4 1 3m-33-10-4 3 1 3" fill="none" stroke={LEO_INK} strokeWidth=".72" opacity=".8" />
      <g fill="#697347" stroke="#51613f" strokeWidth=".55">
        <path d="M-38 15q0-5 4-6-2-5 1-5 5 1 4 5 3 4 2 6ZM26 15q-4-4 0-5-2-5 2-5 3 0 3 5 4-1 5 5Z" />
        <circle cx="18" cy="12" r="2" /><circle cx="-9" cy="11" r="1.65" />
      </g>
      <path d="M-45 16l3-4 4 1 1 3Zm80 0 2-5 4 2 1 3Zm8 0 3-3 4 3Z" fill={PAPER} stroke={LEO_INK} strokeWidth=".9" />
      <path d="M-46 16h92" stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

const LEO_ROADS = 'M-131,35Q-105,50-81,35T-35,20Q-11,28 0,17 M33,10Q53,0 72,9T134,24 M-79,39Q-88,17-96,0 M88,13Q86,-8 101,-30 M64,14Q69,35 91,53';

/** Landmarks at the scale of the whole kingdom, not just another pin by the keep. */
function LeoOutskirts({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g transform={`translate(${cx} ${cy})`} data-leo-landmarks="" strokeLinejoin="round" strokeLinecap="round">
      <path d={LEO_ROADS} fill="none" stroke="#f0e2b9" strokeWidth="4" />
      <path d={LEO_ROADS} fill="none" stroke={LEO_INK} strokeWidth=".95" strokeDasharray="2.4 2" />
      {/* Broken aqueduct on the north-east ridge. */}
      <g transform="translate(100 -34)" fill="#d7c299" stroke={LEO_INK} strokeWidth="1.15">
        <path d="M-29 5Q-4 11 31 5l-8 8h-45Z" fill="#a88a5e" fillOpacity=".32" />
        <path d="M-26 7v-19h23l3 2 5-3 6 3 6-2 6 2 1 17h-5V1q-4-8-8 0v6H6V1Q2-8-2 1v6h-5V0q-4-9-9 0v7Z" />
        <path d="M-24-9h19m-19 5h9m11-5h8l6 1m5 1h6m-39 9v3m10-5v4m14-3v5" fill="none" strokeWidth=".7" />
        <path d="m25 7 3-4 4 2v3Zm-55 0 2-3 3 3Z" />
      </g>
      {/* Bell tower and low annex to the west. */}
      <g transform="translate(-94 -5)" stroke={LEO_INK} strokeWidth="1.1">
        <path d="M-14 3q15-9 30-3l11 9-11 7h-27l-12-5Z" fill="#a88a5e" fillOpacity=".25" />
        <path d="M-7 9v-19l7-10 7 10V9Zm14 0V-1l8-5 8 5V9Z" fill="#ead9b1" />
        <path d="M-8-10 0-20l8 10Zm15 9 8-5 8 5Z" fill="#99754f" />
        <path d="M-2-4v-3q2-3 4 0v3Zm2 13V4m10 3V3m7 4V3m-22-15 4-4" fill="none" />
        <path d="M0-20v-6m-3 2h6m-25 34h17m21 0h12" fill="none" strokeWidth=".85" />
      </g>
      {/* Old market roofs with a well in the square. */}
      <g transform="translate(-80 42)" stroke={LEO_INK} strokeWidth="1">
        <path d="m-30 1 14-13 26-4 19 9 5 19-16 9-33 1Z" fill="#bc9e68" fillOpacity=".28" />
        <path d="M-27 4v-7l10-6 7 5v8Zm17 10V7l9-5 6 3v9Zm20-20 8-6 8 5v7H10Zm9 20V8l7-4 5 3v7Z" fill="#ead9b1" />
        <path d="m-27-3 10-6 7 5m0 11 9-5 6 3m5-12 8-5 8 5m-7 15 7-4 5 3m-46-10v4m13 7v4m22-9v3" fill="none" />
        <ellipse cx="9" cy="5" rx="3.3" ry="2.5" fill="#8d9f9b" />
        <path d="M-22 13q20-9 39 5" fill="none" strokeDasharray="1 2" strokeWidth=".7" />
      </g>
      {/* Stone bridge across the old moat. */}
      <g transform="translate(62 10) rotate(8)" stroke={LEO_INK} strokeWidth="1">
        <path d="M-12 4q12-12 24 0v4l-6-2Q0-3-6 6l-6 2Z" fill="#e5d1a5" />
        <path d="m-9 3 2 2m4-6 1 4m4-4-1 4m7 0-2 2" fill="none" strokeWidth=".7" />
      </g>
      {/* Reclaimed orchard to the south-east. */}
      <g transform="translate(92 52)" stroke="#747e53" strokeWidth=".9">
        <path d="M-25 0-15-11 15-12 28-2 21 13-16 16Z" fill="#b2b183" fillOpacity=".35" strokeDasharray="3 2" />
        {[-14, -5, 4, 13].flatMap((x) => [-4, 5].map((y) => (
          <path key={`${x}:${y}`} d={`M${x} ${y + 3}v-3m-2 1q-2-3 2-5 4 2 2 5Z`} fill="#86915b" />
        )))}
      </g>
    </g>
  );
}

const CROWS = [
  { r: 44, ry: 0.55, d: 16, l: 0, s: 1 },
  { r: 58, ry: 0.5, d: 22, l: -7, s: 0.85 },
  { r: 36, ry: 0.6, d: 13, l: -4, s: 0.9 },
  { r: 70, ry: 0.45, d: 27, l: -15, s: 0.75 },
  { r: 52, ry: 0.55, d: 19, l: -11, s: 0.95 },
];

/** Around the citadel: the star fort's breached walls, a moat run dry, the old town fallen in, fields gone to seed, crows and embers. */
function LeoKingdom() {
  const [cx, cy] = LEO;
  const k = useMemo(() => {
    const r = seeded(808);
    const N = 10;
    const fort = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 50 : 33;
      return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.78] as P;
    });
    const BREACHES = new Set([1, 4, 7]);
    let walls = '';
    const rubble: P[] = [];
    fort.forEach((a, i) => {
      const b = fort[(i + 1) % N];
      if (BREACHES.has(i)) {
        const m1: P = [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35];
        const m2: P = [a[0] + (b[0] - a[0]) * 0.7, a[1] + (b[1] - a[1]) * 0.7];
        walls += `M${a[0].toFixed(1)},${a[1].toFixed(1)}L${m1[0].toFixed(1)},${m1[1].toFixed(1)}M${m2[0].toFixed(1)},${m2[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`;
        for (let j = 0; j < 6; j++) {
          const t = 0.35 + r() * 0.35;
          rubble.push([a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 8, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 8]);
        }
      } else walls += `M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`;
    });
    const moat = toD(roughen(Array.from({ length: 22 }, (_, i) => [cx + Math.cos((i / 22) * Math.PI * 2) * 66, cy + Math.sin((i / 22) * Math.PI * 2) * 52] as P), 0.05, 3));
    const embers = Array.from({ length: 16 }, () => ({ x: cx + (r() - 0.5) * 40, y: cy - 4 + (r() - 0.5) * 16, d: 5 + r() * 5, l: -r() * 10, w: (r() - 0.5) * 30, s: 0.9 + r() * 1.1 }));
    return { walls, rubble, moat, embers, town: blocks(cx, cy, 44, 7, 21, 0.2) };
  }, [cx, cy]);
  return (
    <g className="m-leo" data-kingdom-art="leo" pointerEvents="none" aria-hidden="true">
      <g clipPath="url(#m-coast)">
        <g clipPath="url(#m-r-leo)">
          <ellipse cx={cx} cy={cy} rx="146" ry="104" fill="url(#g-leo-ground)" />
          <LeoOutskirts cx={cx} cy={cy} />
        </g>
      </g>

      {/* The moat, dry in places. */}
      <path d={k.moat} fill="none" stroke="#7da3b5" strokeWidth="6" strokeOpacity="0.55" strokeDasharray="46 20 28 34 60 16" />
      <path d={k.moat} fill="none" stroke={WATER_INK} strokeWidth="0.6" strokeOpacity="0.6" strokeDasharray="2 3" />
      <path id="m-leo-moat-label" d={`M${cx - 52},${cy + 36}Q${cx},${cy + 72} ${cx + 52},${cy + 36}`} fill="none" />
      <text className="bv-map__note is-small" fill={LEO_INK} textAnchor="middle">
        <textPath href="#m-leo-moat-label" startOffset="50%">
          douves asséchées
        </textPath>
      </text>

      {/* The old town, fallen in. */}
      <path d={k.town} fill="#8a7a62" opacity="0.32" />

      {/* The star fort, breached three times. */}
      <path d={k.walls} fill="none" stroke={PAPER} strokeWidth="6" strokeLinecap="round" />
      <path d={k.walls} fill="none" stroke={LEO_INK} strokeWidth="3" strokeLinecap="round" />
      <path d={k.walls} fill="none" stroke={INK} strokeWidth="0.8" strokeLinecap="round" />
      <g fill={LEO_INK}>
        {k.rubble.map(([x, y], i) => (
          <rect key={i} x={x - 1.3} y={y - 1.1} width="2.6" height="2.2" transform={`rotate(${i * 37} ${x} ${y})`} />
        ))}
      </g>

      {/* Embers still rising from the keep. */}
      {k.embers.map((e, i) => (
        <circle key={i} cx={e.x} cy={e.y} r={e.s} fill="#f3b54a" stroke="#a3601c" strokeWidth="0.4" className="m-leo-ember" style={{ animationDuration: `${e.d}s`, animationDelay: `${e.l}s`, '--w': `${e.w}px` } as CSSProperties} />
      ))}
      <Smoke x={cx + 6} y={cy - 30} seed={88} />

      {/* Crows wheeling over the ruin. */}
      {CROWS.map((c, i) => (
        <g key={i} transform={`translate(${cx} ${cy - 18}) scale(1 ${c.ry})`}>
          <g className="m-leo-orbit" style={{ animationDuration: `${c.d}s`, animationDelay: `${c.l}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
            <g transform={`rotate(${i * 72 - 28}) translate(${c.r} 0) rotate(${28 - i * 72}) scale(${c.s} ${(c.s / c.ry).toFixed(2)})`}>
              <path d="M-5,0 Q-2.5,-3 0,0.6 Q2.5,-3 5,0" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" className="m-leo-flap" style={{ animationDelay: `${-i * 0.23}s` }} />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

/* ---------- Vipe: flag, cash, doomscroll and chaos ---------- */

/** One frame of a waving flag: three vertical stripes whose edges ripple with the wind. */
function flagFrame(w: number, h: number, phase: number) {
  const N = 12;
  const wave = (x: number) => Math.sin((x / w) * Math.PI * 2.2 - phase) * 2.6 * (x / w);
  const edge = (x0: number, x1: number, y: number) => Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N).map((x) => [x, y + wave(x)] as P);
  const stripe = (k: number) => {
    const x0 = (w * k) / 3;
    const x1 = (w * (k + 1)) / 3;
    const top = edge(x0, x1, 0);
    const bottom = edge(x0, x1, h).reverse();
    return 'M' + [...top, ...bottom].map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L') + 'Z';
  };
  return { stripes: [0, 1, 2].map(stripe), star: wave(w / 2) };
}

function SenegalFlag({ x, y }: { x: number; y: number }) {
  const w = 34;
  const h = 22;
  const frames = useMemo(() => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => flagFrame(w, h, (k / 8) * Math.PI * 2)), []);
  const loop = (f: (fr: (typeof frames)[number]) => string) => [...frames, frames[0]].map(f).join(';');
  const COLORS = ['#00853f', '#fdef42', '#e31b23'];
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 2.4 : 5.6;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
  }).join('L');
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="0" rx="5" ry="1.8" fill={INK} opacity="0.35" />
      <path d="M0,0 V-58" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <circle cy="-59" r="1.8" fill="#c9a227" stroke={INK} strokeWidth="0.6" />
      <g transform="translate(0.9 -57)">
        {COLORS.map((c, i) => (
          <path key={c} d={frames[0].stripes[i]} fill={c} stroke="#00000033" strokeWidth="0.3">
            <animate attributeName="d" dur="1.6s" repeatCount="indefinite" values={loop((f) => f.stripes[i])} />
          </path>
        ))}
        <g>
          <path d={`M${star}Z`} transform={`translate(${w / 2} ${h / 2}) scale(0.82)`} fill="#00853f" />
          <animateTransform attributeName="transform" type="translate" dur="1.6s" repeatCount="indefinite" values={loop((f) => `0 ${f.star.toFixed(2)}`)} />
        </g>
      </g>
    </g>
  );
}

/** A phone stuck on the feed: posts scroll by forever, hearts and notifications pop out. */
function DoomPhone({ x, y, rot, seed, id }: { x: number; y: number; rot: number; seed: number; id: string }) {
  const r = seeded(seed);
  const posts = Array.from({ length: 8 }, (_, i) => ({ y: i * 13, hue: ['#ff2d6f', '#25f4ee', '#fdef42', '#9b5cff'][Math.floor(r() * 4)], w: 6 + r() * 6 }));
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x="-9" y="-16" width="18" height="32" rx="3.2" fill="#111" stroke={INK} strokeWidth="0.8" />
      <clipPath id={id}>
        <rect x="-7.4" y="-13.6" width="14.8" height="26.4" rx="1.4" />
      </clipPath>
      <rect x="-7.4" y="-13.6" width="14.8" height="26.4" rx="1.4" fill="#1d1d22" />
      <g clipPath={`url(#${id})`}>
        <g className="m-feed" style={{ animationDuration: `${2.6 + r() * 1.4}s` }}>
          {[0, 1].map((rep) =>
            posts.map((p, i) => (
              <g key={`${rep}-${i}`} transform={`translate(0 ${-13 + p.y + rep * 104})`}>
                <rect x="-6.4" y="0.6" width="12.8" height="9.6" rx="1" fill={p.hue} opacity="0.85" />
                <rect x="-6.4" y="10.8" width={p.w} height="1.1" fill="#ddd" opacity="0.7" />
              </g>
            )),
          )}
        </g>
      </g>
      <rect x="-2.6" y="-15" width="5.2" height="1" rx="0.5" fill="#333" />
      {[0, 1, 2].map((i) => (
        <text key={i} x={8 + i * 3} y={-6} className="m-heart" style={{ animationDelay: `${-i * 0.8}s` }} fill="#ff2d6f" fontSize="9">
          ♥
        </text>
      ))}
      <g className="m-notif">
        <rect x="4" y="-24" width="17" height="8" rx="4" fill="#e31b23" />
        <text x="12.5" y="-18" textAnchor="middle" fontSize="6.4" fill="#fff" className="m-notif-t">
          +99
        </text>
      </g>
    </g>
  );
}

function Vipe() {
  const [cx, cy] = VIPE_AT;
  const cash = useMemo(() => {
    const r = seeded(303);
    return Array.from({ length: 18 }, (_, i) => ({
      x: cx + (r() - 0.5) * 96,
      y: cy + (r() - 0.5) * 60,
      note: i % 3 !== 0,
      rot: (r() - 0.5) * 70,
      d: 3.2 + r() * 2.6,
      l: -r() * 6,
      dx: (r() - 0.5) * 40,
    }));
  }, [cx, cy]);
  const chaos = useMemo(() => {
    const r = seeded(404);
    const pts: P[] = [];
    let a = 0;
    for (let i = 0; i < 46; i++) {
      a += 0.35 + r() * 0.9;
      const rad = 34 + r() * 34;
      pts.push([cx + Math.cos(a) * rad * 1.15, cy + Math.sin(a) * rad * 0.9]);
    }
    return toD(smooth(pts, 3), false);
  }, [cx, cy]);
  return (
    <g className="m-vipe">
      {/* Chaos: a tangle no one can follow, and gold glints everywhere. */}
      <circle cx={cx} cy={cy} r="86" fill="url(#g-vipe-glow)" className="m-vipe-glow" />
      <path d={chaos} fill="none" stroke="#d81b7a" strokeWidth="1.1" strokeDasharray="6 4" opacity="0.6" className="m-flow m-jitter" />
      <path d={chaos} fill="none" stroke="#f5b400" strokeWidth="0.8" strokeDasharray="2 7" opacity="0.8" className="m-flow m-jitter is-b" />
      {[[-26, -6], [14, 14], [-6, 18]].map(([dx, dy], i) => (
        <Smoke key={i} x={cx + dx} y={cy + dy - 6} seed={60 + i} />
      ))}

      {/* Money, raining up. */}
      {cash.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y})`}>
          <g className="m-cash" style={{ animationDuration: `${c.d}s`, animationDelay: `${c.l}s`, '--dx': `${c.dx}px`, '--r': `${c.rot}deg` } as CSSProperties}>
            {c.note ? (
              <g>
                <rect x="-7" y="-3.8" width="14" height="7.6" rx="0.8" fill="#6fbf73" stroke="#1f5e2a" strokeWidth="0.7" />
                <circle r="2.2" fill="none" stroke="#1f5e2a" strokeWidth="0.6" />
                <text y="1.9" textAnchor="middle" fontSize="5" fill="#1f5e2a" className="m-cash-t">
                  $
                </text>
              </g>
            ) : (
              <g>
                <circle r="3.6" fill="#f5c542" stroke="#9a7514" strokeWidth="0.8" />
                <circle r="2" fill="none" stroke="#9a7514" strokeWidth="0.5" />
              </g>
            )}
          </g>
        </g>
      ))}

      <DoomPhone x={cx - 62} y={cy - 26} rot={-14} seed={7} id="m-phone-a" />
      <DoomPhone x={cx + 64} y={cy + 20} rot={11} seed={9} id="m-phone-b" />
      <SenegalFlag x={cx + 20} y={cy - 6} />

      <text x={cx - 70} y={cy + 48} className="bv-map__note is-small m-chaos-t" fill="#d81b7a" transform={`rotate(-8 ${cx - 70} ${cy + 48})`}>
        chaos !?
      </text>
    </g>
  );
}

/* ---------- the drawing ---------- */

const seaWaypoints = ([[150, 470], [104, 640], [150, 840], [420, 900], [820, 894], [1120, 858], [1300, 790]] as P[])
  .map(([x, y]): P => [x, y + NORTH_EXTENSION]);
const SEA_ROUTE = toD(smooth([PORT, ...seaWaypoints, [VIPE_AT[0] - 40, VIPE_AT[1] + 10]], 6), false);
const AIR_ROUTE = `M${VIPE_AT[0] + 10},${VIPE_AT[1] + 26} C1390,1120 1500,1165 ${W},1140`;
const BUNKER = PINS[4].pos;
const MANOR = PINS[9].pos;
const TUNNEL = `M${BUNKER[0] - 8},${BUNKER[1]} C${BUNKER[0] - 150},${BUNKER[1] + 30} ${PINS[0].pos[0] + 150},${PINS[0].pos[1] + 120} ${PINS[0].pos[0] + 10},${PINS[0].pos[1] + 12}`;
const NOISE = [50, 86, 124].map((r, i) => ({ r, d: toD(roughen(Array.from({ length: 10 }, (_, k) => [MANOR[0] + Math.cos((k / 10) * Math.PI * 2) * r, MANOR[1] + Math.sin((k / 10) * Math.PI * 2) * r * 0.82] as P), 0.18, 6)), db: [95, 80, 65][i] }));
const POWER: P[] = [[462, 858], [450, 812], [436, 766], [422, 722]].map(([x, y]) => [x, y + NORTH_EXTENSION]);
const SLOWER_ZONE = toD(roughen(Array.from({ length: 10 }, (_, k) => [PINS[2].pos[0] + Math.cos((k / 10) * Math.PI * 2) * 62, PINS[2].pos[1] + Math.sin((k / 10) * Math.PI * 2) * 50] as P), 0.25, 6));
const CIRCLED = toD(roughen(Array.from({ length: 9 }, (_, k) => [Math.cos((k / 9) * Math.PI * 2 + 0.3) * 24, Math.sin((k / 9) * Math.PI * 2 + 0.3) * 21] as P), 0.22, 4));

const REGION_LABELS: { t: string; p: P; size: number; ink: string; rot?: number }[] = [
  { t: 'Brighter', p: [384, 572 + NORTH_EXTENSION], size: 34, ink: '#5d48a8' },
  { t: 'Faster', p: [1052, 556 + NORTH_EXTENSION], size: 46, ink: RED },
  { t: 'Ajax', p: [716, 400 + NORTH_EXTENSION], size: 26, ink: '#3d7d3c' },
  { t: 'Terres brûlées', p: [728, 720 + NORTH_EXTENSION], size: 18, ink: '#7a5f45', rot: -5 },
];

const SPOTS: [P, string][] = [
  [at(124, 42), '504'],
  [at(222, 40), '487'],
  [at(372, 94), '611'],
  [at(60, 200), '212'],
];

// Each city has a ground plan and an elevation, like the Leo citadel, not a generic capital marker.
type NeighbourId = (typeof NEIGHBOURS)[number]['id'];

const CITY_PLANS: Record<NeighbourId, { ground: string; streets: string; roofs: string; detail: string }> = {
  heaven: {
    ground: 'M-65 9Q-57-11-34-12L-17-20 20-18 37-8Q65-9 68 13L52 28 7 37-38 30Z',
    streets: 'M-57 14Q-39 24-19 20L12 24Q39 25 58 11 M-46 6Q-34 14-21 11 M23 10Q41 13 51 3 M-9 27l-5 7m31-7 7 6',
    roofs: 'M-52 15V4l8-10 8 10v11Z M-34 16V0l5-3v-4h5v4l6 3v16Z M-17 16V1h5v-14Q-12-24 0-30Q12-24 12-13V1h5v15Z M20 15V0l8-12 8 12v15Z M39 14V6l8-11 8 11v8Z',
    detail: 'M-46 7v5m4-5v5m14-6v8M-5-8v7m10-7v7M-3 16V8Q0 3 3 8v8M27 1v10m4-10v10M0-30v-10m-3 3h6',
  },
  exagone: {
    ground: 'M-57 6l21-29h72L57 6 36 34h-72Z',
    streets: 'M-47 7l16-22h62l16 22-16 20h-62Z M-35 22h70M-28 28h56m-41 4h26M-52 12l-12 8m116-8 12 8',
    roofs: 'M-52 16V4l7-5 7 5v12Z M38 16V4l7-5 7 5v12Z M-34 18v-5h4V-1h-4v-5L0-21 34-6v5h-4v14h4v5Z',
    detail: 'M-28-1h56M-23 0v12m9-12v12m9-12v12m10-12v12m9-12v12m9-12v12M-34 13h68M-44 6v6m88-6v6',
  },
  access: {
    ground: 'M-68-15h45l17-7h48l28 12v32L49 37H-48l-20-13Z',
    streets: 'M-58-9V27m18-38v43m15-42v45m53-50v50m18-48v44m15-37v30M-64 4h128M-62 22h124M-20 25h42v8h-42Z',
    roofs: 'M-60 12v-16l7-6 7 6v16Z M-39 12V-8l8-6 8 6v20Z M-17 15V-3h6v-8Q0-25 11-11v8h6v18Z M24 12V-9l9-7 9 7v21Z M48 12v-15l7-6 7 6v15Z',
    detail: 'M-54-1v9m24-14v14m-5-14v14m67-15v15m5-15v15m18-8v8M-10-3h20M-6 3v9m6-9v9m6-9v9M-14 16h28m-17 9h6',
  },
  omega: {
    ground: 'M-66-14h26l15-12h57l19 11h15v35L49 35h-98L-66 19Z',
    streets: 'M-58-9h19l16-11h53l17 11h11v25L47 28h-94l-11-12ZM-58 20h116M-53 26h106m-68 5h30',
    roofs: 'M-52 15v-25l11 6 11-6 9 5v20Z M-22 15V-9h6v-10h8v-9H8v9h8v10h6v24Z M21 15v-18l8-6h6v-16h6v17h6v-23h6v40l-5 6Z',
    detail: 'M-48 1h22m-22 5h22m-22 5h22M-13-10h26m-26 6h26m-26 6h26m-26 6h26M-5 15V7h10v8M26 3h22m-22 6h22M-2-29v-7m0 1 11-3',
  },
  empire: {
    ground: 'M-53-4l14-17 20 9 8-7 21 3 9-6 17 10 21 1-3 16-10 5 5 12-22 2-17 9-14-6-21 5-11-11-20-3Z',
    streets: 'M-49 14l17-8 15 13 11-8 15 7 10-11 14 1 19-9M-35-12l7 16m15 17-8 10m35-10 7 9m15-26 13 9',
    roofs: 'M-48 9l2-13 9-6 9 9-2 14Z M-26 13l1-17 12-3 5 9-3 13Z M-7 12l3-14 7-5 9 6-1 16Z M14 13l3-22 12 3 4 17Z M36 9l2-12 9-6 9 6-2 12Z',
    detail: 'M-43 1l8 2m12 4 8-2m13-3h7m14-13 2-8m0 1 10 4m-9 13 6 2m13-1h7m-81 19 7-2m45 6 7-3',
  },
};

function CityArt({ id, tint, ink }: { id: NeighbourId; tint: readonly number[]; ink: string }) {
  const { ground, streets, roofs, detail } = CITY_PLANS[id];
  const color = `rgb(${tint.join(' ')})`;
  return (
    <g className="m-city-art" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {id === 'heaven' && <g fill="#fff9e6" stroke={ink} strokeWidth=".65" opacity=".8">
        <path d="M-78 3q0-9 12-9 3-10 15-7 6-9 17-3 11 0 15 10l13 3q6 5-3 8Z" />
        <path d="M27-12q2-9 13-7 4-9 15-5 8-3 17 4 12 0 15 8Z" />
      </g>}
      <path d={ground} transform="translate(2 3)" fill={ink} opacity=".24" />
      <path d={ground} fill={color} fillOpacity={id === 'empire' ? '.36' : '.68'} stroke={ink} strokeWidth={id === 'omega' ? '2.7' : '1.15'} strokeDasharray={id === 'empire' ? '6 4' : undefined} />
      <path d={streets} fill="none" stroke={PAPER} strokeWidth="2.6" />
      <path d={streets} fill="none" stroke={ink} strokeOpacity=".65" strokeWidth=".65" />
      <path d={roofs} transform="translate(1.7 2)" fill={ink} opacity=".27" />
      <path d={roofs} fill={id === 'omega' || id === 'empire' ? color : PAPER} stroke={ink} strokeWidth="1.8" />
      <path d={detail} fill="none" stroke={ink} strokeWidth="1.15" />
      {id === 'exagone' && <g stroke={ink} strokeWidth=".9">
        {[-11, 0, 11].map((x, i) => <g key={x} transform={`translate(${x} -20)`}>
          <path d="M0 0v-15" />
          <path d="M0-15h8l-2 3 2 3H0Z" fill={['#e8c35f', color, '#bf9be2'][i]} />
        </g>)}
      </g>}
      {id === 'access' && <g fill={ink} opacity=".75">
        {[-52, -32, 33, 54].map((x) => <circle key={x} cx={x} cy="26" r="2.1" />)}
      </g>}
    </g>
  );
}

function NeighbourCities() {
  return (
    <g pointerEvents="none" clipPath="url(#m-coast)">
      {NEIGHBOURS.map(({ id, city: [x, y], tint, ink }) => (
        <g key={id} clipPath={`url(#m-r-${id})`}>
          <g data-city-art={id} transform={`translate(${x} ${y})`}>
            <CityArt id={id} tint={tint} ink={ink} />
          </g>
        </g>
      ))}
    </g>
  );
}

function Drawing({ relief }: { relief: { sea: string; land: string } | null }) {
  const urban = useMemo(
    () => ({
      brighter: blocks(...PINS[0].pos, 62, 11, 3, -0.14),
      g4: blocks(...PINS[8].pos, 22, 8, 5, 0.3),
      vipe: blocks(...VIPE_AT, 20, 7, 9, 0.5),
    }),
    [],
  );
  return (
    <>
      {relief ? <image href={relief.sea} width={W} height={H} preserveAspectRatio="none" /> : <rect width={W} height={H} fill="#cfe1e1" />}
      <Ripples />
      {relief ? <image href={relief.land} width={W} height={H} preserveAspectRatio="none" clipPath="url(#m-coast)" /> : <path d={COAST_D} fill="#e4dfc4" />}

      {/* Each power's border band, inside its own edge. */}
      <g clipPath="url(#m-coast)">
        {REGIONS.map((r) => (
          <g key={r.id} clipPath={`url(#m-r-${r.id})`}>
            <path d={toD(r.pts)} fill="none" stroke={r.ink} strokeOpacity="0.26" strokeWidth="16" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <Graticule />

      <g clipPath="url(#m-coast)">
        <path d={RIVERS.join('')} fill="#7da3b5" />
      </g>
      <path d={LAKE_D} fill="#c3d9dc" stroke={WATER_INK} strokeWidth="0.9" />
      <text x={at(128, 243)[0]} y={at(128, 243)[1] + 4} textAnchor="middle" className="bv-map__water is-small">Lac des Balls</text>

      <BrighterAura />
      <path d={urban.brighter} fill="#4a3796" opacity="0.6" />
      <g fill="#5e5068" opacity="0.62">
        <path d={urban.g4} />
        <path d={urban.vipe} />
      </g>
      <Megalopolis />
      <LeoKingdom />

      <path d={SLOWER_ZONE} fill="url(#p-restricted)" stroke={RED} strokeWidth="1.4" strokeDasharray="7 3" />

      {/* The manor's noise, measured. */}
      <g fill="none" stroke="#a63f6c" strokeWidth="1" strokeDasharray="2 3" opacity="0.8">
        {NOISE.map((z) => (
          <path key={z.r} d={z.d} />
        ))}
      </g>
      {NOISE.map((z) => (
        <text key={z.r} x={MANOR[0] + z.r * 0.72} y={MANOR[1] - z.r * 0.58} className="bv-map__note" fill="#a63f6c">
          {z.db} dB
        </text>
      ))}

      <g clipPath="url(#m-coast)">
        {BORDERS.map((b, i) => (
          <g key={i} fill="none" strokeLinecap="round">
            <path d={b.d} stroke={PAPER} strokeOpacity="0.7" strokeWidth="4" />
            <path d={b.d} stroke={b.disputed ? RED : '#45363c'} strokeWidth={b.disputed ? 1.5 : 1.3} strokeDasharray={b.disputed ? '8 4' : '10 3 2 3'} />
          </g>
        ))}
      </g>
      <path d={COAST_D} fill="none" stroke={WATER_INK} strokeWidth="1.2" strokeLinejoin="round" />

      {/* Roads, tracks, the military road and what runs under them. */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {ROADS.tracks.map((d, i) => (
          <path key={i} d={d} stroke="#6f5a44" strokeWidth="1.1" strokeDasharray="5 3" />
        ))}
        {ROADS.main.map((d, i) => (
          <path key={i} d={d} stroke={INK} strokeWidth="4" />
        ))}
        {ROADS.main.map((d, i) => (
          <path key={i} d={d} stroke="#e8a467" strokeWidth="2.4" />
        ))}
        {ROADS.military.map((d, i) => (
          <path key={i} d={d} stroke={RED} strokeWidth="1.6" strokeDasharray="9 3 2 3" />
        ))}
        <path id="m-tunnel" d={TUNNEL} stroke="#7a5f45" strokeWidth="1.5" strokeDasharray="2 4" className="m-flow" />
        <path d={toD(POWER, false)} stroke={INK} strokeWidth="0.9" />
      </g>
      {POWER.map(([x, y]) => (
        <path key={y} d={`M${x - 3},${y - 3}h6v6h-6Z M${x - 6},${y}h12`} fill={PAPER} stroke={INK} strokeWidth="0.9" />
      ))}
      <text className="bv-map__note is-small" fill="#7a5f45">
        <textPath href="#m-tunnel" startOffset="30%">
          galerie souterraine (non vérifiée)
        </textPath>
      </text>

      {/* Sea and air links between Brighter and Vipe. */}
      <path id="m-sea-route" d={SEA_ROUTE} fill="none" stroke={WATER_INK} strokeWidth="1.2" strokeDasharray="7 5" className="m-flow" />
      <text className="bv-map__water is-small">
        <textPath href="#m-sea-route" startOffset="46%">
          liaison régulière Brighter – Vipe
        </textPath>
      </text>
      <path id="m-air" d={AIR_ROUTE} fill="none" stroke={INK} strokeWidth="0.9" strokeDasharray="2 4" />
      <text className="bv-map__note is-small" fill={INK}>
        <textPath href="#m-air" startOffset="24%">
          vers Dakar →
        </textPath>
      </text>

      {/* The checkpoint on the Faster road, and Brighter's harbour. */}
      <g transform={`translate(${CHECKPOINT[0]} ${CHECKPOINT[1]}) rotate(-20)`}>
        <rect x="-1.6" y="-9" width="3.2" height="18" fill={RED} />
      </g>
      <text x={CHECKPOINT[0]} y={CHECKPOINT[1] + 24} textAnchor="middle" className="bv-map__note is-small" fill={RED}>
        poste-frontière
      </text>
      <g transform={`translate(${PORT[0]} ${PORT[1]})`} fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round">
        <circle cy="-7" r="2.4" />
        <path d="M0,-4.6 V7 M-6,2 Q-5,7 0,7 Q5,7 6,2 M-3.5,-1.5 H3.5" />
      </g>

      {[PINS[5].pos, PINS[6].pos].map(([x, y], i) => (
        <Smoke key={x} x={x} y={y - 12} seed={20 + i} />
      ))}

      {SPOTS.map(([[x, y], t]) => (
        <g key={t}>
          <path d={`M${x},${y - 4} l3.6,6 h-7.2Z`} fill={INK} />
          <text x={x + 6} y={y + 3} className="bv-map__spot">
            {t}
          </text>
        </g>
      ))}
      <text x="560" y={150 + NORTH_EXTENSION} textAnchor="middle" className="bv-map__relief">
        Monts des Ardennes
      </text>
      <text x="620" y={54 + NORTH_EXTENSION} textAnchor="middle" className="bv-map__water">
        Mer des Ardennes
      </text>
      <text x="640" y={972 + NORTH_EXTENSION} textAnchor="middle" className="bv-map__water is-big">
        Golfe de Mézières
      </text>
      <text transform={`translate(${W - 86} 470) rotate(90)`} textAnchor="middle" className="bv-map__water">
        Mer de Sedan
      </text>
      <path id="m-meuse" d={MEUSE_LABEL} fill="none" />
      <text className="bv-map__water is-river">
        <textPath href="#m-meuse">Meuse</textPath>
      </text>

      <Snowfall />
      <BrighterMagic />
      <Vipe />
      <NeighbourCities />

      {REGION_LABELS.map((l) => (
        <text key={l.t} x={l.p[0]} y={l.p[1]} textAnchor="middle" className="bv-map__region-name" fill={l.ink} fontSize={l.size} transform={l.rot ? `rotate(${l.rot} ${l.p[0]} ${l.p[1]})` : undefined}>
          {l.t}
        </text>
      ))}
    </>
  );
}

function Place({ p, i, on, onKey }: { p: Pin; i: number; on: boolean; onKey: (e: ReactKeyboardEvent, p: Pin) => void }) {
  const [x, y] = p.pos;
  const [dx, dy, anchor] = p.label;
  const ink = p.ink ?? (p.hostile ? RED : INK);
  const hasCityArt = NEIGHBOURS.some(({ id }) => id === p.region);
  return (
    <g data-pin={i} className={`bv-map__pin${on ? ' is-on' : ''}`} tabIndex={0} role="button" aria-label={`${p.name}, ${p.tag}: ${p.desc}`} onKeyDown={(e) => onKey(e, p)}>
      {hasCityArt ? <rect x={x - 60} y={y - 36} width="120" height="70" fill="transparent" /> : <circle cx={x} cy={y} r="26" fill="transparent" />}
      {on && <path className="m-circled" d={CIRCLED} transform={`translate(${x} ${y})${hasCityArt ? ' scale(2.4 1.65)' : ''}`} pathLength={1} />}
      {!hasCityArt && <g transform={`translate(${x} ${y})`} className="bv-map__sym">
        {p.n === 10 ? (
          <g stroke={INK} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
            <path d="M-23,12 H23 M-19,11 V-3 H19 V11Z" fill={PAPER} />
            <path d="M-22,-3 L-17,-10 H17 L22,-3Z" fill="#a63f6c" />
            <path d="M-9,11 V-10 L0,-18 L9,-10 V11Z" fill={PAPER} />
            <path d="M-11,-10 L0,-21 L11,-10Z" fill="#a63f6c" />
            <path d="M-15,-9 V-16 H-12 V-9 M12,-9 V-16 H15 V-9" fill={PAPER} />
            <path d="M-17,1 H-13 V5 H-17Z M13,1 H17 V5 H13Z M-2,-10 H2 V-6 H-2Z" fill="#a63f6c" />
            <path d="M-3,11 V4 Q0,0 3,4 V11Z" fill={INK} />
            <path d="M-27,6 Q-31,1 -27,-4 M27,6 Q31,1 27,-4" fill="none" stroke="#a63f6c" />
          </g>
        ) : <MapSymbol kind={p.kind} hostile={p.hostile} ink={ink} />}
      </g>}
      <text x={x + dx} y={y + dy} textAnchor={anchor} className="bv-map__place" fill={ink} fontSize={p.size}>
        {p.name}
      </text>
      {p.note && (
        <text x={x + dx} y={y + dy + p.size * 0.82} textAnchor={anchor} className="bv-map__note" fill={ink}>
          {p.note}
        </text>
      )}
    </g>
  );
}

/* ---------- the legend ---------- */

const LEGEND_SYMBOLS: [Kind, string, boolean?][] = [
  ['capital', 'Capitale'],
  ['town', 'Localité'],
  ['village', 'Village'],
  ['camp', 'Camp'],
  ['manor', 'Manoir'],
  ['bunker', 'Bunker'],
  ['ruins', 'Ruines'],
  ['crater', 'Site détruit'],
  ['restricted', 'Zone interdite', true],
];
const LEGEND_LINES: [ReactNode, string][] = [
  [<path key="1" d="M2,8H40" stroke="#45363c" strokeWidth="1.4" strokeDasharray="10 3 2 3" />, 'Frontière'],
  [<path key="2" d="M2,8H40" stroke={RED} strokeWidth="1.6" strokeDasharray="8 4" />, 'Frontière contestée'],
  [<Fragment key="3"><path d="M2,8H40" stroke={INK} strokeWidth="4" /><path d="M2,8H40" stroke="#e8a467" strokeWidth="2.4" /></Fragment>, 'Route'],
  [<path key="4" d="M2,8H40" stroke="#6f5a44" strokeWidth="1.2" strokeDasharray="5 3" />, 'Piste'],
  [<path key="5" d="M2,8H40" stroke="#7a5f45" strokeWidth="1.6" strokeDasharray="2 4" />, 'Galerie souterraine'],
  [<path key="6" d="M2,8H40" stroke={WATER_INK} strokeWidth="1.3" strokeDasharray="7 5" />, 'Liaison maritime'],
];

/* ---------- the map ---------- */

interface View {
  s: number;
  x: number;
  y: number;
}

export function TerritoryMap({ onClose, still }: { onClose: () => void; still: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const board = useRef<SVGGElement>(null);
  const coords = useRef<HTMLSpanElement>(null);
  const view = useRef<View>({ s: 1, x: 0, y: 0 });
  const fit = useRef(1);
  const tween = useRef(0);
  const [picked, setPicked] = useState<Pin | null>(null);
  const [legend, setLegend] = useState(false);
  const [relief, setRelief] = useState<{ sea: string; land: string } | null>(null);

  useEffect(() => {
    let live = true;
    reliefImages().then((r) => live && setRelief(r));
    return () => {
      live = false;
    };
  }, []);

  const apply = useCallback(() => {
    const el = svg.current;
    if (!el) return;
    const v = view.current;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    v.s = Math.min(fit.current * 6, Math.max(fit.current * 0.9, v.s));
    const clamp = (p: number, size: number, port: number) => (size <= port ? (port - size) / 2 : Math.min(60, Math.max(port - size - 60, p)));
    v.x = clamp(v.x, W * v.s, vw);
    v.y = clamp(v.y, H * v.s, vh);
    board.current?.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.s})`);
  }, []);

  /** Moves the view so map point (mx, my) sits at screen point (px, py) at zoom s. */
  const go = useCallback(
    (s: number, mx: number, my: number, px: number, py: number, ms = 0) => {
      cancelAnimationFrame(tween.current);
      const from = { ...view.current };
      const to = { s, x: px - mx * s, y: py - my * s };
      if (!ms || still) {
        view.current = to;
        return apply();
      }
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / ms);
        const e = 1 - (1 - k) ** 4;
        view.current = { s: from.s + (to.s - from.s) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
        apply();
        if (k < 1) tween.current = requestAnimationFrame(step);
      };
      tween.current = requestAnimationFrame(step);
    },
    [apply, still],
  );

  const reset = useCallback(
    (ms = 0, whole = false) => {
      const el = svg.current;
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      fit.current = Math.min(vw / W, vh / H) * 0.96;
      // A phone held upright would show a thin strip: start closer, and let the map be dragged.
      const s = whole ? fit.current : Math.min(Math.max(fit.current, (vh * 0.8) / H), fit.current * 2.6);
      go(s, W / 2, H / 2, vw / 2, vh / 2, ms);
    },
    [go],
  );

  useEffect(() => {
    if (still) svg.current?.pauseAnimations();
  }, [still]);

  useEffect(() => {
    reset();
    const onResize = () => reset();
    addEventListener('resize', onResize);
    return () => {
      removeEventListener('resize', onResize);
      cancelAnimationFrame(tween.current);
    };
  }, [reset]);

  const zoomAt = useCallback(
    (factor: number, px: number, py: number, ms = 0) => {
      const v = view.current;
      go(v.s * factor, (px - v.x) / v.s, (py - v.y) / v.s, px, py, ms);
    },
    [go],
  );

  const fly = useCallback(
    (p: Pin) => {
      const el = svg.current;
      if (!el) return;
      setPicked(p);
      const s = Math.max(view.current.s, fit.current * 2.2);
      const narrow = el.clientWidth < 700;
      go(s, p.pos[0], p.pos[1], el.clientWidth * (narrow ? 0.5 : 0.56), el.clientHeight * (narrow ? 0.34 : 0.42), 750);
      if (narrow) setLegend(false);
    },
    [go],
  );

  // Drag with one finger or the mouse, pinch with two, wheel to zoom.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let downAt: { x: number; y: number; target: EventTarget | null } | null = null;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      cancelAnimationFrame(tween.current);
      const p = local(e);
      pts.set(e.pointerId, p);
      if (pts.size === 1) {
        moved = 0;
        downAt = { ...p, target: e.target };
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      if (coords.current) {
        const v = view.current;
        coords.current.textContent = `${dms(latAt((p.y - v.y) / v.s))} N · ${dms(lonAt((p.x - v.x) / v.s))} E`;
      }
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const v = view.current;
      if (pts.size === 1) {
        v.x += p.x - prev.x;
        v.y += p.y - prev.y;
        moved += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
        pts.set(e.pointerId, p);
        apply();
        return;
      }
      const [a, b] = [...pts.entries()].map(([id, q]) => (id === e.pointerId ? p : q));
      const [a0, b0] = [...pts.values()];
      const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y);
      const d1 = Math.hypot(a.x - b.x, a.y - b.y);
      pts.set(e.pointerId, p);
      moved += 10;
      if (d0 > 0) zoomAt(d1 / d0, (a.x + b.x) / 2, (a.y + b.y) / 2);
    };
    const onUp = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size || !downAt) return;
      if (moved < 8) {
        const pin = (downAt.target as Element | null)?.closest?.('[data-pin]');
        if (pin) fly(PINS[Number(pin.getAttribute('data-pin'))]);
        else setPicked(null);
      }
      downAt = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
    };
    el.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [apply, zoomAt, fly]);

  // Escape closes the card first, then the map; the terminal behind does not hear it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (picked) setPicked(null);
      else onClose();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [picked, onClose]);

  const center = (factor: number) => {
    const el = svg.current;
    if (el) zoomAt(factor, el.clientWidth / 2, el.clientHeight / 2, 320);
  };
  const onPinKey = useCallback(
    (e: ReactKeyboardEvent, p: Pin) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fly(p);
      }
    },
    [fly],
  );
  const region = picked && REGIONS.find((r) => r.id === picked.region);

  return (
    <div className={`bv-map${still ? ' is-still' : ''}`} role="dialog" aria-modal="true" aria-label="Carte de Charleville mézière">
      <svg ref={svg} className="bv-map__svg" role="img" aria-label="Carte des territoires">
        <defs>
          <clipPath id="m-coast">
            <path d={COAST_D} />
          </clipPath>
          <clipPath id="m-inner">
            <rect x={FRAME} y={FRAME} width={W - FRAME * 2} height={H - FRAME * 2} />
          </clipPath>
          {REGIONS.map((r) => (
            <clipPath key={r.id} id={`m-r-${r.id}`}>
              <path d={toD(r.pts)} />
            </clipPath>
          ))}
          <pattern id="p-restricted" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0,0 V9" stroke={RED} strokeOpacity="0.45" strokeWidth="1.4" />
          </pattern>
          <filter id="m-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id="m-smog" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <radialGradient id="g-faster-glow">
            <stop offset="0" stopColor="#e3160a" stopOpacity="0.62" />
            <stop offset="0.35" stopColor="#d01a0e" stopOpacity="0.38" />
            <stop offset="0.7" stopColor="#c01e12" stopOpacity="0.12" />
            <stop offset="1" stopColor="#c01e12" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-vipe-glow">
            <stop offset="0" stopColor="#ffd23f" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#ff3d8b" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ff3d8b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="g-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff5a3c" stopOpacity="0.75" />
            <stop offset="0.6" stopColor="#ff3a24" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ff3a24" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="g-leo-ground">
            <stop offset="0" stopColor="#6e5233" stopOpacity="0.32" />
            <stop offset="0.55" stopColor="#8a6a42" stopOpacity="0.14" />
            <stop offset="1" stopColor="#8a6a42" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-leo-glow">
            <stop offset="0" stopColor="#ffcf6a" stopOpacity="0.55" />
            <stop offset="0.5" stopColor="#e8a440" stopOpacity="0.2" />
            <stop offset="1" stopColor="#e8a440" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-br-rose">
            <stop offset="0" stopColor="#ff8fd0" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#ff9fd8" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ff9fd8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-br-violet">
            <stop offset="0" stopColor="#9a6cff" stopOpacity="0.52" />
            <stop offset="0.5" stopColor="#b48cff" stopOpacity="0.24" />
            <stop offset="1" stopColor="#b48cff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-br-peri">
            <stop offset="0" stopColor="#7d93ff" stopOpacity="0.45" />
            <stop offset="0.5" stopColor="#9fb0ff" stopOpacity="0.2" />
            <stop offset="1" stopColor="#9fb0ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-br-heart">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="0.3" stopColor="#f3e4ff" stopOpacity="0.7" />
            <stop offset="0.65" stopColor="#c9a9ff" stopOpacity="0.3" />
            <stop offset="1" stopColor="#8f6cff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="g-br-star">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.4" stopColor="#f6e6ff" />
            <stop offset="1" stopColor="#8f6cff" />
          </radialGradient>
          <radialGradient id="g-br-halo">
            <stop offset="0" stopColor="#c9a9ff" stopOpacity="0.8" />
            <stop offset="0.45" stopColor="#b48cff" stopOpacity="0.3" />
            <stop offset="1" stopColor="#8f6cff" stopOpacity="0" />
          </radialGradient>
          <filter id="m-shadow" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>

        <g ref={board}>
          <rect x="-4" y="10" width={W + 8} height={H + 8} fill="#000" opacity="0.55" filter="url(#m-shadow)" />
          <rect width={W} height={H} fill={PAPER} />
          <g clipPath="url(#m-inner)" className="bv-map__sheet">
            <Drawing relief={relief} />
            {PINS.map((p, i) => (
              <Place key={p.n} p={p} i={i} on={picked?.n === p.n} onKey={onPinKey} />
            ))}
            <Compass />
            <Cartouche />
          </g>
          <Frame />
        </g>
      </svg>

      <header className="bv-map__title">
        <h2>Charleville Mézière</h2>
        <small>carte politique · frontières non reconnues</small>
      </header>

      <div className="bv-map__top">
        <button type="button" className="bv-map__btn is-text" onClick={() => setLegend((l) => !l)} aria-pressed={legend}>
          Légende
        </button>
        <button type="button" className="bv-map__btn" onClick={onClose} aria-label="Fermer la carte">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M3,3 L13,13 M13,3 L3,13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="bv-map__zoom">
        <button type="button" onClick={() => center(1.5)} aria-label="Zoomer">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8,2.5 V13.5 M2.5,8 H13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" onClick={() => center(1 / 1.5)} aria-label="Dézoomer">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M2.5,8 H13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" onClick={() => reset(500, true)} aria-label="Voir toute la carte">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M2.5,6 V2.5 H6 M10,2.5 H13.5 V6 M13.5,10 V13.5 H10 M6,13.5 H2.5 V10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {legend && (
        <aside className="bv-map__legend" aria-label="Légende et lieux">
          <h3>Légende</h3>
          <ul className="bv-map__keys">
            {LEGEND_SYMBOLS.map(([k, t, hostile]) => (
              <li key={k}>
                <svg viewBox="-14 -12 28 24" width="28" height="24" aria-hidden="true">
                  <MapSymbol kind={k} hostile={hostile} />
                </svg>
                {t}
              </li>
            ))}
            {LEGEND_LINES.map(([g, t]) => (
              <li key={t}>
                <svg viewBox="0 0 42 16" width="42" height="16" aria-hidden="true" fill="none">
                  {g}
                </svg>
                {t}
              </li>
            ))}
          </ul>
          <h3>Index des lieux</h3>
          <ol className="bv-map__index">
            {PINS.map((p) => (
              <li key={p.n}>
                <button type="button" onClick={() => fly(p)} aria-current={picked?.n === p.n}>
                  <span className="bv-map__index-n">{p.n}</span>
                  <span className="bv-map__index-name">{p.name}</span>
                  <span className="bv-map__index-tag" data-hostile={p.hostile || undefined}>
                    {p.tag}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      )}

      {picked && (
        <article key={picked.n} className="bv-map__card" style={{ '--c': region?.ink ?? INK } as CSSProperties}>
          <header>
            <span className="bv-map__card-tag" data-hostile={picked.hostile || undefined}>
              {picked.tag}
            </span>
            <span className="bv-map__card-coords">
              {dms(latAt(picked.pos[1]))} N · {dms(lonAt(picked.pos[0]))} E
            </span>
          </header>
          <h3>{picked.name}</h3>
          {region && <p className="bv-map__card-region">Territoire : {region.name}</p>}
          <p>{picked.desc}</p>
          <button type="button" onClick={() => setPicked(null)} aria-label="Fermer la fiche">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M3,3 L13,13 M13,3 L3,13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </article>
      )}

      <span ref={coords} className="bv-map__coords" aria-hidden="true">
        49°46′ N · 4°43′ E
      </span>
      <p className="bv-map__hint">glisser pour se déplacer · pincer ou molette pour zoomer · toucher un lieu</p>
    </div>
  );
}


