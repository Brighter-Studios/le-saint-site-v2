import { forwardRef } from 'react';

/** A two-stroke chevron that hints at the section above or below, and goes there. */
export const SectionArrow = forwardRef<HTMLButtonElement, { dir: 'up' | 'down'; label: string; onGo: () => void }>(function SectionArrow(
  { dir, label, onGo },
  ref,
) {
  return (
    <button ref={ref} type="button" className={`bv-arrow bv-arrow--${dir}`} onClick={onGo} aria-label={label}>
      <svg viewBox="0 0 56 28" aria-hidden="true">
        <path d={dir === 'down' ? 'M6 6 28 22 50 6' : 'M6 22 28 6 50 22'} />
      </svg>
    </button>
  );
});
