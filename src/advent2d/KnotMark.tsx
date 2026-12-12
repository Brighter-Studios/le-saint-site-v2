/**
 * Day 13 is OpenAI's door: six rounded links turned around a centre, in the spirit of OpenAI's mark without copying
 * it. Same drawing as the canvas knot of day13/kit.ts, so the door looks the same on the calendar and in the opening.
 */
const R = 46;
const LINK_W = R * 0.5;
const LINK_H = R * 1.04;
const TURN = (0.52 * 180) / Math.PI;

export function KnotMark({ className, color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg className={className} viewBox="-50 -50 100 100" aria-hidden="true">
      <g fill="none" stroke={color} strokeWidth={(R * 0.14).toFixed(2)}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect
            key={i}
            x={-LINK_W / 2}
            y={-LINK_H / 2}
            width={LINK_W}
            height={LINK_H}
            rx={LINK_W / 2}
            transform={`rotate(${i * 60}) translate(${(R * 0.36).toFixed(2)} ${(-R * 0.1).toFixed(2)}) rotate(${TURN.toFixed(2)})`}
          />
        ))}
      </g>
    </svg>
  );
}
