import { useCallback, useEffect, useRef, useState } from 'react';
import { API } from './calendar';

export type Unlock = { type: 'day'; day: number } | { type: 'secret'; event: string };

export interface CollectionItem {
  id: string;
  title: string;
  description: string;
  hint: string;
  model: string;
  unlock: Unlock;
}

interface Progress {
  name: string;
  items: Record<string, string>;
  complete: boolean;
}

const NAME_KEY = 'bb-advent-2026-collector';
const FOUND_KEY = 'bb-advent-2026-found';
const REVEAL_KEY = 'bb-advent-2026-reveal';
const EVENTS_KEY = 'bb-advent-2026-events';

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: the session still remembers */
  }
}

/** Same rule as the server: 2 to 24 letters, digits, spaces, dots, dashes, apostrophes or underscores. */
export function cleanName(raw: string): string | null {
  const name = raw.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 24) return null;
  return /^[\p{L}\p{N}][\p{L}\p{N} ._'’-]*$/u.test(name) ? name : null;
}

const UNLOCKS_KEY = 'bb-advent-2026-unlocks';

/** The collector name saved on this device, if any. */
export const savedCollectorName = () => read<string | null>(NAME_KEY, null);

/** Things a secret code unlocked (e.g. `carte`), remembered on this device. */
export const isUnlockedHere = (what: string) => read<string[]>(UNLOCKS_KEY, []).includes(what);
export function rememberUnlock(what: string) {
  const list = read<string[]>(UNLOCKS_KEY, []);
  if (!list.includes(what)) write(UNLOCKS_KEY, [...list, what]);
}

/** Whether `what` is unlocked on this device or, through the server, under the saved collector name. */
export async function checkUnlock(what: string): Promise<boolean> {
  if (isUnlockedHere(what)) return true;
  const name = savedCollectorName();
  if (!name) return false;
  try {
    const res = await fetch(collectorUrl(name), { cache: 'no-store' });
    const data = (await res.json()) as { unlocks?: string[] };
    if (!res.ok || !data.unlocks?.includes(what)) return false;
    rememberUnlock(what);
    return true;
  } catch {
    return false;
  }
}

/**
 * Something happened away from the calendar page (the Pirate Chest's token): remembered on this device. The
 * collection hands out the secret items it unlocks the next time the calendar loads, with their reveal.
 */
export function rememberEvent(event: string) {
  const stored = read<unknown>(EVENTS_KEY, []);
  const list = Array.isArray(stored) ? stored : [];
  if (!list.includes(event)) write(EVENTS_KEY, [...list, event]);
}

const collectorUrl = (name: string) => `${API}/collection/collectors/${encodeURIComponent(name)}`;

async function postClaim(name: string, ids: string[], events: string[]): Promise<Progress> {
  const res = await fetch(`${collectorUrl(name)}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: ids, events }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/**
 * The 2026 collection. Items found on this device are kept locally; once a name is set,
 * they are sent to the server, which keeps the progress under that name.
 */
export function useCollection(open: boolean) {
  const [items, setItems] = useState<CollectionItem[] | null>(null);
  const [name, setNameState] = useState<string | null>(() => read<string | null>(NAME_KEY, null));
  const [found, setFound] = useState<Record<string, string>>(() => read(FOUND_KEY, {}));
  const [reveals, setReveals] = useState<string[]>(() => read(REVEAL_KEY, []));
  const [events, setEvents] = useState<string[]>(() => read(EVENTS_KEY, []));
  const eventsRef = useRef(events);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingDays = useRef<number[]>([]);
  const foundRef = useRef(found);
  useEffect(() => {
    foundRef.current = found;
    write(FOUND_KEY, found);
  }, [found]);
  useEffect(() => write(REVEAL_KEY, reveals), [reveals]);
  // Merged with what is stored: another page (the Pirate Chest) may have added an event since this one loaded.
  useEffect(() => {
    const stored = read<unknown>(EVENTS_KEY, []);
    write(EVENTS_KEY, [...new Set([...(Array.isArray(stored) ? stored : []), ...events])]);
  }, [events]);

  const merge = useCallback((server: Record<string, string>) => {
    setFound((prev) => {
      const missing = Object.keys(server).filter((id) => !prev[id]);
      return missing.length ? { ...prev, ...Object.fromEntries(missing.map((id) => [id, server[id]])) } : prev;
    });
  }, []);

  /** Sends every item found here to `who`, then takes back what the server knows. */
  const sync = useCallback(
    async (who: string) => {
      const p = await postClaim(who, Object.keys(foundRef.current), eventsRef.current);
      merge(p.items);
      return p;
    },
    [merge],
  );

  /** Gives the items that match `hit` and are not yet found, then syncs them when a name is set. */
  const give = useCallback(
    (list: CollectionItem[], hit: (it: CollectionItem) => boolean) => {
      const fresh = list.filter((it) => hit(it) && !foundRef.current[it.id]);
      if (!fresh.length) return;
      const at = new Date().toISOString();
      const next = { ...foundRef.current, ...Object.fromEntries(fresh.map((it) => [it.id, at])) };
      foundRef.current = next;
      setFound(next);
      setReveals((r) => [...r, ...fresh.map((it) => it.id).filter((id) => !r.includes(id))]);
      if (name) sync(name).catch(() => {});
    },
    [name, sync],
  );

  const earn = useCallback(
    (list: CollectionItem[], day: number) => give(list, (it) => it.unlock.type === 'day' && it.unlock.day === day),
    [give],
  );

  const earnRef = useRef(earn);
  const giveRef = useRef(give);
  useEffect(() => {
    giveRef.current = give;
  }, [give]);
  useEffect(() => {
    earnRef.current = earn;
  }, [earn]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch(`${API}/collection`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { open: boolean; items?: CollectionItem[] }) => {
        if (!alive) return;
        const list = data.open ? (data.items ?? []) : [];
        setItems(list);
        // Items that no longer exist never get their animation.
        setReveals((r) => r.filter((id) => list.some((it) => it.id === id)));
        for (const d of pendingDays.current) earnRef.current(list, d);
        pendingDays.current = [];
        const heard = eventsRef.current;
        if (heard.length) giveRef.current(list, (it) => it.unlock.type === 'secret' && heard.includes(it.unlock.event));
      })
      .catch(() => alive && setItems((v) => v ?? []));
    return () => {
      alive = false;
    };
  }, [open]);

  // A saved name pulls the progress made on other devices.
  useEffect(() => {
    if (!open || !name) return;
    sync(name).catch(() => {});
  }, [open, name, sync]);

  /** A day's door was opened: hands out the items tied to it. */
  const earnDay = useCallback(
    (day: number) => {
      if (items) earn(items, day);
      else if (!pendingDays.current.includes(day)) pendingDays.current.push(day);
    },
    [items, earn],
  );

  /** Something happened on the site (the terminal finished booting, a file read): hands out the secret items it unlocks. */
  const earnEvent = useCallback(
    (event: string) => {
      if (!eventsRef.current.includes(event)) {
        eventsRef.current = [...eventsRef.current, event];
        setEvents(eventsRef.current);
      }
      if (items) give(items, (it) => it.unlock.type === 'secret' && it.unlock.event === event);
    },
    [items, give],
  );

  const setName = useCallback(
    async (raw: string) => {
      const clean = cleanName(raw);
      if (!clean) {
        setError('Use 2 to 24 letters or digits.');
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const p = await sync(clean);
        setNameState(p.name);
        write(NAME_KEY, p.name);
        return true;
      } catch {
        setError("Couldn't reach the server. Try again in a moment.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [sync],
  );

  const clearName = useCallback(() => {
    setNameState(null);
    write(NAME_KEY, null);
  }, []);

  const dismissReveal = useCallback(() => setReveals((r) => r.slice(1)), []);

  const list = items ?? [];
  const owned = list.filter((it) => found[it.id]);
  return {
    items: list,
    loaded: items !== null,
    found,
    owned: owned.length,
    total: list.length,
    name,
    saving,
    error,
    setName,
    clearName,
    earnDay,
    earnEvent,
    reveal: list.find((it) => it.id === reveals[0]) ?? null,
    dismissReveal,
  };
}

export type CollectionState = ReturnType<typeof useCollection>;
