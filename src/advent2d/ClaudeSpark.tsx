/** Day 12 is Claude's door: an irregular clay spark, the rays of different lengths, like the Claude mark. */
const RAYS = [1, 0.74, 0.92, 0.68, 0.97, 0.78, 0.88, 0.7, 1, 0.8, 0.9, 0.72];
const TILTS = [0, 4, -3, 5, -2, 3, -4, 2, -3, 4, -2, 3];

const LINES = RAYS.map((len, i) => {
  const a = ((i * 30 + TILTS[i]) * Math.PI) / 180;
  const r = 46 * len;
  return { x1: Math.cos(a) * 7, y1: Math.sin(a) * 7, x2: Math.cos(a) * r, y2: Math.sin(a) * r };
});

export function ClaudeSpark({ className, color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg className={className} viewBox="-50 -50 100 100" aria-hidden="true">
      <g stroke={color} strokeWidth="8.5" strokeLinecap="round">
        {LINES.map((l, i) => (
          <line key={i} x1={l.x1.toFixed(2)} y1={l.y1.toFixed(2)} x2={l.x2.toFixed(2)} y2={l.y2.toFixed(2)} />
        ))}
      </g>
      <circle r="9" fill={color} />
    </svg>
  );
}
