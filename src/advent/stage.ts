/**
 * The calendar's stage: a pause that visitors see, while the real calendar waits behind `?override`.
 *
 * Every build is live unless it is built with ADVENT_STAGE=paused (the variable reaches Vite as VITE_ADVENT_STAGE):
 *   docker compose up -d --build                        the real calendar (the default, since 2026-12-11)
 *   ADVENT_STAGE=paused docker compose up -d --build    the pause
 * deploy/stage.sh paused|live does the same and restarts prod.
 *
 * While paused, the days from PAUSE_FROM on are closed. Those in PAUSE_RED read as unavailable (red); the rest are
 * greyed with no countdown. The whole calendar leans red, and its motion starts off.
 * Adding `?override` to the URL shows the real calendar for that tab; `?override=off` brings the pause back.
 */

const BUILT: 'live' | 'paused' = import.meta.env.VITE_ADVENT_STAGE === 'paused' ? 'paused' : 'live';

const OVERRIDE_KEY = 'bb-advent-override';

/** The first day closed while paused. */
export const PAUSE_FROM = 5;
/** The closed days that read as unavailable (red); the other closed days are greyed. */
export const PAUSE_RED: readonly number[] = [5, 6];

function overridden(): boolean {
  try {
    const param = new URLSearchParams(location.search).get('override');
    if (param !== null) {
      if (param === 'off') {
        sessionStorage.removeItem(OVERRIDE_KEY);
        document.cookie = 'bb_advent_override=; Path=/; Max-Age=0; SameSite=Lax; Secure';
      } else {
        sessionStorage.setItem(OVERRIDE_KEY, '1');
        document.cookie = 'bb_advent_override=1; Path=/; SameSite=Lax; Secure';
      }
      return param !== 'off';
    }
    // Client-side routes drop the query string, so the choice is kept for the tab.
    return sessionStorage.getItem(OVERRIDE_KEY) === '1';
  } catch {
    return false;
  }
}

const OVERRIDDEN = overridden();
/** True when `?override` is active for this tab, including after client-side navigation. */
export const OVERRIDE = OVERRIDDEN;

/** True while visitors see the pause. Read once, when the page loads. */
export const PAUSED = BUILT === 'paused' && !OVERRIDDEN;

/**
 * A day whose time has come but that has no content on the server (a day that was skipped): it stays closed and
 * greyed, with no countdown. `?override` shows it as the server sends it.
 */
export function isSkipped(day: { unlocked: boolean; ready?: boolean }): boolean {
  return !OVERRIDDEN && day.unlocked && day.ready === false;
}

/** How a closed day shows: red or grey during the pause, grey when skipped, otherwise null. */
export function pauseOf(n: number, skipped = false): 'unavailable' | 'waiting' | null {
  if (PAUSED && n >= PAUSE_FROM) return PAUSE_RED.includes(n) ? 'unavailable' : 'waiting';
  return skipped ? 'waiting' : null;
}
