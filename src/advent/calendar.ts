import type { Wing } from '../kit/api';

export const API = '/api/advent';
export const DAY_COUNT = 25;

export interface CalendarDay {
  n: number;
  unlockAt: string;
  unlocked: boolean;
  ready?: boolean;
  version?: string;
  title?: string;
  wing?: Wing;
  tags?: string[];
  teaser?: string;
  /** Picture shown faintly on the door once the day has been opened. */
  cover?: string;
}

export interface Calendar {
  year: number;
  timezone: string;
  serverNow: string;
  days: CalendarDay[];
}

export const WING_LABEL: Record<Wing, string> = {
  studios: 'Studios',
  build: 'Build',
  independant: 'Independent',
};

/** Used before the API answers (or when it is down): every day locked, at Paris midnight. */
export function fallbackCalendar(year = 2026): Calendar {
  return {
    year,
    timezone: 'Europe/Paris',
    serverNow: new Date().toISOString(),
    days: Array.from({ length: DAY_COUNT }, (_, i) => ({
      n: i + 1,
      // December is always UTC+1 in Paris.
      // In 2026, day 1 exceptionally opens at noon instead of midnight.
      unlockAt: new Date(Date.UTC(year, 11, i + 1) - 3600_000 + (year === 2026 && i === 0 ? 12 * 3600_000 : 0)).toISOString(),
      unlocked: false,
    })),
  };
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
export const dayDate = (d: CalendarDay) => {
  const s = dateFmt.format(new Date(d.unlockAt));
  return s;
};

export function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function humanWait(ms: number): string {
  const { d, h, m } = splitDuration(ms);
  if (d > 0) return h > 0 ? `in ${d}d ${h}h` : `in ${d}d`;
  if (h > 0) return `in ${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `in ${m} min`;
  return 'in a moment';
}
