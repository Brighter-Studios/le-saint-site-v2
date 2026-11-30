import type { CSSProperties } from 'react';
import { starPath } from '../scene/StarMark';

interface Props {
  size: number;
  className?: string;
  style?: CSSProperties;
  /** Lower is slimmer. */
  pinch?: number;
  /** Soft halo behind the star. */
  halo?: boolean;
  /** Thin horizontal and vertical lens flare lines. */
  flare?: boolean;
}

/** The Brighter four-point sparkle: a slim star with a white core and a lilac halo. */
export function Sparkle({ size, className, style, pinch = 0.1, halo = true, flare = false }: Props) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      {halo && <circle r="34" fill="url(#bv-sparkle-halo)" />}
      {flare && (
        <g strokeWidth="0.8" strokeLinecap="round">
          <path d="M-50 0H50" stroke="url(#bv-sparkle-flare-h)" />
          <path d="M0 -50V50" stroke="url(#bv-sparkle-flare-v)" opacity="0.6" />
        </g>
      )}
      <path d={starPath(44, pinch)} fill="url(#bv-sparkle-fill)" />
      <path d={starPath(20, pinch * 1.6)} fill="#fff" />
    </svg>
  );
}

/** Gradients shared by every Sparkle on the page; rendered once. */
export function SparkleDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <radialGradient id="bv-sparkle-fill">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#fbefff" />
          <stop offset="1" stopColor="#c9a9ff" stopOpacity="0.85" />
        </radialGradient>
        <radialGradient id="bv-sparkle-halo">
          <stop offset="0" stopColor="#e4c8ff" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#b48cff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#8f6cff" stopOpacity="0" />
        </radialGradient>
        {/* A straight line has an empty bounding box, so flares need user-space gradients. */}
        <linearGradient id="bv-sparkle-flare-h" gradientUnits="userSpaceOnUse" x1="-50" x2="50" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bv-sparkle-flare-v" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-50" y2="50">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
