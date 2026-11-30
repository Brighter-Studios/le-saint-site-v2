import { forwardRef } from 'react';
import { splitDuration } from '../advent/calendar';
import house from './assets/house-3d.webp';
import { CHALET_OPENS_AT } from './chaletFx';

const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * A small house in the corner of the calendar, with the chalet's countdown above it.
 * Icon: "House" from Microsoft Fluent Emoji 3D (MIT licence, github.com/microsoft/fluentui-emoji).
 */
export const ChaletSign = forwardRef<HTMLButtonElement, { now: number; onGo: () => void }>(function ChaletSign({ now, onGo }, ref) {
  const left = CHALET_OPENS_AT - now;
  const open = left <= 0;
  const { d, h, m, s } = splitDuration(left);
  const label = open
    ? 'The Chalet is open. Go down to the chalet'
    : `The Chalet opens in ${d} days, ${h} hours and ${m} minutes. Go down to the chalet`;

  return (
    <button ref={ref} type="button" className="bv-house" onClick={onGo} aria-label={label}>
      <span className="bv-house__clock" aria-hidden="true">
        {open ? (
          'Open'
        ) : (
          <>
            {d > 0 && (
              <span className="bv-house__days">
                {d}
                <small>d</small>
              </span>
            )}
            {p2(h)}:{p2(m)}:{p2(s)}
          </>
        )}
      </span>
      <img className="bv-house__img" src={house} alt="" width={256} height={256} draggable={false} />
    </button>
  );
});
