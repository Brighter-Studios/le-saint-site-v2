import type { ReactNode } from 'react';

const EMBERS = Array.from({ length: 9 }, (_, i) => i);

/** Stone hearth with a living fire. `mantel` renders on the mantel shelf. */
export function Fireplace({ mantel }: { mantel: ReactNode }) {
  return (
    <div className="hearth">
      <div className="hearth__chimney" aria-hidden="true" />
      <div className="hearth__mantel">
        <div className="hearth__mantel-items">{mantel}</div>
        <div className="hearth__shelf" aria-hidden="true" />
      </div>
      <div className="hearth__body" aria-hidden="true">
        <div className="hearth__box">
          <div className="hearth__glow" />
          <svg className="fire" viewBox="0 0 200 160" preserveAspectRatio="xMidYMax meet">
            <defs>
              <radialGradient id="flameOuter" cx="0.5" cy="0.85" r="0.8">
                <stop offset="0" stopColor="#ffb347" />
                <stop offset="0.6" stopColor="#f0702c" />
                <stop offset="1" stopColor="#b8361c" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="flameInner" cx="0.5" cy="0.9" r="0.8">
                <stop offset="0" stopColor="#fff6d6" />
                <stop offset="0.5" stopColor="#ffd36e" />
                <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g className="fire__flames">
              <path className="flame flame--a" d="M60 140 C40 110 58 84 70 64 C74 88 86 92 88 74 C100 96 110 118 96 140Z" fill="url(#flameOuter)" />
              <path className="flame flame--b" d="M84 142 C66 104 92 70 102 34 C112 66 140 84 126 116 C122 128 118 136 112 142Z" fill="url(#flameOuter)" />
              <path className="flame flame--c" d="M110 142 C104 116 124 98 132 76 C142 98 154 118 142 142Z" fill="url(#flameOuter)" />
              <path className="flame flame--d" d="M86 142 C78 120 96 100 102 78 C110 100 124 116 116 142Z" fill="url(#flameInner)" />
            </g>
            <g className="fire__logs">
              <rect x="44" y="134" width="112" height="16" rx="8" fill="#4a2a17" transform="rotate(-6 100 142)" />
              <rect x="50" y="138" width="104" height="15" rx="7.5" fill="#5d3620" transform="rotate(7 100 146)" />
              <circle cx="152" cy="133" r="6" fill="#7c4a2a" />
              <circle cx="152" cy="133" r="3" fill="#a3683c" />
              <ellipse cx="100" cy="150" rx="58" ry="5" fill="#ff8a2a" opacity="0.5" />
            </g>
          </svg>
          {EMBERS.map((i) => (
            <span key={i} className="ember" style={{ ['--i' as string]: i }} />
          ))}
        </div>
        <div className="hearth__hearthstone" />
      </div>
    </div>
  );
}
