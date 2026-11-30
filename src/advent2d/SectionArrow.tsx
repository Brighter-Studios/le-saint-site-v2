import { forwardRef } from 'react';

/** A two-stroke chevron that hints at the section above or below, and goes there. */
export const SectionArrow = forwardRef<HTMLButtonElement, { to: 'calendar' | 'chalet'; onGo: () => void }>(function SectionArrow(
  { to, onGo },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`bv-arrow bv-arrow--${to}`}
      onClick={onGo}
      aria-label={to === 'chalet' ? 'Go down to the Cabin' : 'Go up to the calendar'}
    >
      <svg viewBox="0 0 56 28" aria-hidden="true">
        <path d={to === 'chalet' ? 'M6 6 28 22 50 6' : 'M6 22 28 6 50 22'} />
      </svg>
    </button>
  );
});
