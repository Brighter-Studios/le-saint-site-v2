import { useCallback, useEffect, useRef, useState } from 'react';
import { API } from './calendar';

export type Unlock = { type: 'day'; day: number };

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

const collectorUrl = (name: string) => `${API}/collection/collectors/${encodeURIComponent(name)}`;

async function postClaim(name: string, ids: string[]): Promise<Progress> {
  const res = await fetch(`${collectorUrl(name)}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: ids }),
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingDays = useRef<number[]>([]);
  const foundRef = useRef(found);
  useEffect(() => {
    foundRef.current = found;
    write(FOUND_KEY, found);
  }, [found]);
  useEffect(() => write(REVEAL_KEY, reveals), [reveals]);

  const merge = useCallback((server: Record<string, string>) => {
    setFound((prev) => {
      const missing = Object.keys(server).filter((id) => !prev[id]);
      return missing.length ? { ...prev, ...Object.fromEntries(missing.map((id) => [id, server[id]])) } : prev;
    });
  }, []);

  /** Sends every item found here to `who`, then takes back what the server knows. */
  const sync = useCallback(
    async (who: string) => {
      const p = await postClaim(who, Object.keys(foundRef.current));
      merge(p.items);
      return p;
    },
    [merge],
  );

  const earn = useCallback(
    (list: CollectionItem[], day: number) => {
      const fresh = list.filter((it) => it.unlock.type === 'day' && it.unlock.day === day && !foundRef.current[it.id]);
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

  const earnRef = useRef(earn);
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
    reveal: list.find((it) => it.id === reveals[0]) ?? null,
    dismissReveal,
  };
}

export type CollectionState = ReturnType<typeof useCollection>;
