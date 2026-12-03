import { useCallback, useEffect, useRef, useState } from 'react';
import { API, type Calendar, fallbackCalendar } from './calendar';

/**
 * Loads the calendar, keeps a server-synced clock and listens for live unlocks.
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

  // Live unlocks pushed by the server.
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

function readStored(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}

function store(opened: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(opened));
  } catch {
    /* private mode: the session still remembers */
  }
}

const union = (prev: number[], extra: number[]) => {
  const missing = extra.filter((n) => !prev.includes(n));
  return missing.length ? [...prev, ...missing] : prev;
};

/**
 * The doors this visitor has opened. Every door starts closed. Once a collector name is set,
 * the opened doors are kept under that name on the server, so they follow it to other devices.
 */
export function useOpened(name: string | null) {
  // `?refermer=2` closes a door again in this browser, so its opening can be played once more.
  const [opened, setOpened] = useState<number[]>(() => {
    const list = readStored();
    const again = Number(new URLSearchParams(location.search).get('refermer'));
    if (!list.includes(again)) return list;
    const kept = list.filter((n) => n !== again);
    store(kept);
    return kept;
  });

  const markOpened = useCallback((n: number) => {
    setOpened((prev) => {
      if (prev.includes(n)) return prev;
      const next = [...prev, n];
      store(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!name) return;
    let alive = true;
    fetch(`${API}/collection/collectors/${encodeURIComponent(name)}/days`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: opened }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { days: number[] }) => {
        if (!alive) return;
        setOpened((prev) => {
          const next = union(prev, data.days);
          if (next !== prev) store(next);
          return next;
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [name, opened]);

  return { opened, markOpened };
}
