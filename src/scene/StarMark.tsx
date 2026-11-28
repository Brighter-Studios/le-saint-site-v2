import { useId } from 'react';

/** The Brighter Builds four-point star, redrawn from the original logo. */
export function starPath(r: number, pinch = 0.13) {
  const k = r * pinch;
  return `M0 ${-r} Q${k} ${-k} ${r} 0 Q${k} ${k} 0 ${r} Q${-k} ${k} ${-r} 0 Q${-k} ${-k} 0 ${-r}Z`;
}

export function StarMark({ size = 28, glow = true, className }: { size?: number; glow?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--star-a)" />
          <stop offset="0.5" stopColor="var(--star-b)" />
          <stop offset="1" stopColor="var(--star-c)" />
        </linearGradient>
        <radialGradient id={`h${id}`}>
          <stop offset="0" stopColor="var(--star-a)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--star-a)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glow && <circle r="50" fill={`url(#h${id})`} />}
      <path d={starPath(38)} fill={`url(#g${id})`} strokeLinejoin="round" stroke={`url(#g${id})`} strokeWidth="5" />
    </svg>
  );
}
