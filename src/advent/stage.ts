/**
 * The calendar's stage: a pause that visitors see, while the real calendar waits behind `?override`.
 *
 * Every build is paused unless it is built with ADVENT_STAGE=live (the variable reaches Vite as VITE_ADVENT_STAGE):
 *   ADVENT_STAGE=live docker compose up -d --build     the real calendar, no pause
 *   docker compose up -d --build                        back to the pause (the default)
 * deploy/stage.sh paused|live does the same and restarts prod.
 *
 * While paused, the days from PAUSE_FROM on are closed. Those in PAUSE_RED read as unavailable (red); the rest are
 * greyed with no countdown. The whole calendar leans red, and its motion starts off.
 * Adding `?override` to the URL shows the real calendar for that tab; `?override=off` brings the pause back.
 */

const BUILT: 'live' | 'paused' = import.meta.env.VITE_ADVENT_STAGE === 'live' ? 'live' : 'paused';

const OVERRIDE_KEY = 'bb-advent-override';

/** The first day closed while paused. */
export const PAUSE_FROM = 5;
/** The closed days that read as unavailable (red); the other closed days are greyed. */
export const PAUSE_RED: readonly number[] = [5, 6];

function overridden(): boolean {
  try {
    const param = new URLSearchParams(location.search).get('override');
    if (param !== null) {
      if (param === 'off') sessionStorage.removeItem(OVERRIDE_KEY);
      else sessionStorage.setItem(OVERRIDE_KEY, '1');
      return param !== 'off';
    }
    // Client-side routes drop the query string, so the choice is kept for the tab.
    return sessionStorage.getItem(OVERRIDE_KEY) === '1';
  } catch {
    return false;
  }
}

/** True while visitors see the pause. Read once, when the page loads. */
export const PAUSED = BUILT === 'paused' && !overridden();

/** How a day shows during the pause, or null when it is not paused. */
export function pauseOf(n: number): 'unavailable' | 'waiting' | null {
  if (!PAUSED || n < PAUSE_FROM) return null;
  return PAUSE_RED.includes(n) ? 'unavailable' : 'waiting';
}
