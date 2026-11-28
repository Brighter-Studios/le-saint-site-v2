import type { ComponentType } from 'react';
import type { DayProps } from '../kit/api';
import { API, type CalendarDay } from './calendar';

type DayModule = { default: ComponentType<DayProps> };
const cache = new Map<string, Promise<DayModule>>();

export function loadDay(day: CalendarDay): Promise<DayModule> {
  const url = `${API}/days/${day.n}/module.js?v=${day.version ?? ''}`;
  let p = cache.get(url);
  if (!p) {
    p = import(/* @vite-ignore */ url) as Promise<DayModule>;
    // A failed import must be retryable.
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}
