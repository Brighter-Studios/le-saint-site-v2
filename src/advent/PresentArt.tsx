import { motion, type Transition } from 'motion/react';
import { useId } from 'react';
import { starPath } from '../scene/StarMark';
import type { Wrapping } from './wrapping';

export type PresentVisual = 'wrapped' | 'unwrapping' | 'open';

const spring: Transition = { type: 'spring', stiffness: 260, damping: 18, mass: 0.8 };

function PatternDef({ id, w }: { id: string; w: Wrapping }) {
  switch (w.pattern) {
    case 'stripes':
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="14" height="14" fill={w.paper} />
          <rect width="4" height="14" fill={w.motif} opacity="0.55" />
        </pattern>
      );
    case 'dots':
      return (
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={w.paper} />
          <circle cx="3" cy="3" r="1.6" fill={w.motif} opacity="0.7" />
          <circle cx="9" cy="9" r="1.6" fill={w.motif} opacity="0.7" />
        </pattern>
      );
    case 'stars':
      return (
        <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill={w.paper} />
          <path d={starPath(4.5)} transform="translate(5 6)" fill={w.motif} opacity="0.85" />
          <path d={starPath(3)} transform="translate(16 17)" fill={w.motif} opacity="0.55" />
        </pattern>
      );
    case 'checks':
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill={w.paper} />
          <rect width="8" height="16" fill={w.motif} opacity="0.18" />
          <rect width="16" height="8" fill={w.motif} opacity="0.18" />
        </pattern>
      );
    default:
      return (
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={w.paper} />
        </pattern>
      );
  }
}

/**
 * The box itself, drawn in a 100-wide coordinate system. Height follows the wrapping ratio.
 * Lid and bow animate on SVG user units.
 */
export function PresentArt({ w, visual }: { w: Wrapping; visual: PresentVisual }) {
  const uid = useId().replace(/:/g, '');
  const pat = `p${uid}`;
  const shade = `s${uid}`;
  const glow = `g${uid}`;
  const bodyH = Math.round(100 * w.ratio);
  const lidY = 26;
  const bodyY = lidY + 12;
  const H = bodyY + bodyH;
  const open = visual !== 'wrapped';

  return (
    <svg viewBox={`0 0 100 ${H}`} className="present__art" overflow="visible" aria-hidden="true">
      <defs>
        <PatternDef id={pat} w={w} />
        <linearGradient id={shade} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="1" r="1">
          <stop offset="0" stopColor="#fff4c9" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#ffc35c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Light escaping the open box */}
      <motion.path
        d={`M12 ${bodyY} L-30 -60 L130 -60 L88 ${bodyY}Z`}
        fill={`url(#${glow})`}
        initial={false}
        animate={{ opacity: open ? (visual === 'unwrapping' ? 1 : 0.55) : 0, scaleY: open ? 1 : 0.2 }}
        style={{ originY: 1, transformBox: 'fill-box' }}
        transition={{ duration: visual === 'unwrapping' ? 0.5 : 0.3, ease: [0.23, 1, 0.32, 1] }}
      />

      {/* Body */}
      <rect x="10" y={bodyY} width="80" height={bodyH} rx="3" fill={`url(#${pat})`} />
      <rect x="10" y={bodyY} width="80" height={bodyH} rx="3" fill={`url(#${shade})`} />
      {open && <rect x="12" y={bodyY} width="76" height="5" fill="#000" opacity="0.35" />}
      <rect x="45" y={bodyY} width="10" height={bodyH} fill={w.ribbon} />
      <rect x="45" y={bodyY} width="10" height={bodyH} fill={`url(#${shade})`} opacity="0.6" />

      {/* Lid + bow */}
      <motion.g
        initial={false}
        animate={
          open
            ? { x: 58, y: bodyH * 0.55 + 8, rotate: 74 }
            : { x: 0, y: 0, rotate: 0 }
        }
        transition={visual === 'unwrapping' ? { ...spring, delay: 0.16 } : spring}
        style={{ transformBox: 'fill-box', originX: 0.5, originY: 0.5 }}
      >
        <rect x="5" y={lidY} width="90" height="14" rx="3" fill={`url(#${pat})`} />
        <rect x="5" y={lidY} width="90" height="14" rx="3" fill={`url(#${shade})`} />
        <rect x="5" y={lidY + 11} width="90" height="3" fill="#000" opacity="0.2" />
        <rect x="45" y={lidY} width="10" height="14" fill={w.ribbon} />
        <motion.g
          initial={false}
          animate={open ? { scale: 0, opacity: 0, rotate: -40 } : { scale: 1, opacity: 1, rotate: 0 }}
          transition={{ duration: 0.22, ease: [0.4, 0, 1, 1] }}
          style={{ transformBox: 'fill-box', originX: 0.5, originY: 1 }}
        >
          <path d={`M50 ${lidY} C36 ${lidY - 22} 18 ${lidY - 10} 30 ${lidY - 2} C38 ${lidY + 2} 46 ${lidY} 50 ${lidY}Z`} fill={w.ribbon} />
          <path d={`M50 ${lidY} C64 ${lidY - 22} 82 ${lidY - 10} 70 ${lidY - 2} C62 ${lidY + 2} 54 ${lidY} 50 ${lidY}Z`} fill={w.ribbon} />
          <path d={`M50 ${lidY} C36 ${lidY - 22} 18 ${lidY - 10} 30 ${lidY - 2}`} stroke="#000" strokeOpacity="0.18" strokeWidth="1.5" fill="none" />
          <path d={`M50 ${lidY} C64 ${lidY - 22} 82 ${lidY - 10} 70 ${lidY - 2}`} stroke="#000" strokeOpacity="0.18" strokeWidth="1.5" fill="none" />
          <ellipse cx="50" cy={lidY - 1} rx="6" ry="5" fill={w.ribbon} />
          <ellipse cx="50" cy={lidY - 1} rx="6" ry="5" fill="#000" opacity="0.12" />
        </motion.g>
      </motion.g>
    </svg>
  );
}
