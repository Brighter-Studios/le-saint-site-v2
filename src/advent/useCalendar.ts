import { useCallback, useEffect, useRef, useState } from 'react';
import { API, type Calendar, fallbackCalendar } from './calendar';

/**
 * Loads the calendar, keeps a server-synced clock and listens for midnight unlocks.
 * The server decides what is open; the client clock only drives countdowns.
 */
export function useCalendar() {
  const [calendar, setCalendar] = useState<Calendar>(() => fallbackCalendar());
  const [online, setOnline] = useState<boolean | null>(null);
  const [arrivals, setArrivals] = useState<number[]>([]);
  const offset = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    const t0 = Date.now();
    try {
      const res = await fetch(`${API}/calendar`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data: Calendar = await res.json();
      const t1 = Date.now();
      offset.current = Date.parse(data.serverNow) - (t0 + t1) / 2;
      setCalendar(data);
      setOnline(true);
      return data;
    } catch {
      setOnline(false);
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Second ticker aligned to the wall clock.
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now() + offset.current;
      setNow(t);
      id = setTimeout(tick, 1000 - (t % 1000) + 5);
    };
    tick();
    return () => clearTimeout(id);
  }, []);

  // Live unlocks pushed at midnight.
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(`${API}/events`);
    es.addEventListener('unlock', (e) => {
      const { n } = JSON.parse((e as MessageEvent).data) as { n: number };
      void refresh().then(() => setArrivals((a) => (a.includes(n) ? a : [...a, n])));
    });
    es.addEventListener('hello', () => void refresh());
    return () => es.close();
  }, [refresh]);

  // Fallback if the event stream missed the boundary (sleeping laptop, proxy hiccup).
  const nextLocked = calendar.days.find((d) => !d.unlocked);
  const nextAt = nextLocked ? Date.parse(nextLocked.unlockAt) : null;
  const nextN = nextLocked?.n;
  // While overdue, retry at most every 5 s.
  const retrySlot = nextAt !== null && now >= nextAt + 1500 ? Math.floor(now / 5000) : null;
  useEffect(() => {
    if (retrySlot === null || nextN === undefined) return;
    void refresh().then((d) => {
      if (d?.days[nextN - 1]?.unlocked) setArrivals((a) => (a.includes(nextN) ? a : [...a, nextN]));
    });
  }, [retrySlot, nextN, refresh]);

  return { calendar, now, online, arrivals, nextLocked, nextAt };
}

const KEY = 'bb-advent-2026-opened';

export function useOpened() {
  const [opened, setOpened] = useState<number[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : [];
    } catch {
      return [];
    }
  });
  const markOpened = useCallback((n: number) => {
    setOpened((prev) => {
      if (prev.includes(n)) return prev;
      const next = [...prev, n];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* private mode: the session still remembers */
      }
      return next;
    });
  }, []);
  return { opened, markOpened };
}
