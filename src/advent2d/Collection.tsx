import './collection.css';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { type CSSProperties, forwardRef, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CollectionItem, CollectionState } from '../advent/collection';
import type { Gallery } from './galleryEngine';
import { SectionArrow } from './SectionArrow';
import { paintStars, startDream } from './dreamSky';
import { Sparkle } from './Sparkle';

const foundFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
const pad = (i: number) => String(i + 1).padStart(2, '0');

/** Empty plinths at the end of the carousel, for the pieces still to come. */
const GHOSTS = 3;
const EASE = [0.23, 1, 0.32, 1] as const;
/** Dust drifting up through the spotlight: left (% of the beam), delay (s), duration (s), size (px). */
const MOTES = Array.from({ length: 12 }, (_, i) => ({
  x: 18 + ((i * 37) % 64),
  t: -((i * 1.7) % 9),
  d: 7 + ((i * 13) % 6),
  s: 2 + (i % 3),
}));

/**
 * The collection's dream, darker than the calendar's night: a nebula turning slowly about the plinths.
 * It leans a little toward the pointer.
 */
const ColSky = memo(function ColSky({ moving }: { moving: boolean }) {
  const dream = useRef<HTMLCanvasElement>(null);
  const starsA = useRef<HTMLCanvasElement>(null);
  const starsB = useRef<HTMLCanvasElement>(null);
  const layers = useRef<{ dream: ReturnType<typeof startDream> } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const l = { dream: startDream(dream.current!, () => setReady(true)) };
    layers.current = l;
    const stopA = paintStars(starsA.current!, 2026);
    const stopB = paintStars(starsB.current!, 1225);
    return () => {
      stopA();
      stopB();
      l.dream.stop();
      layers.current = null;
    };
  }, []);
  useEffect(() => {
    layers.current?.dream.setMoving(moving);
    if (!moving) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const x = (e.clientX / innerWidth) * 2 - 1;
      const y = (e.clientY / innerHeight) * 2 - 1;
      layers.current?.dream.setPointer(x, y);
    };
    addEventListener('pointermove', onMove);
    return () => removeEventListener('pointermove', onMove);
  }, [moving]);
  return (
    <div className="bv-col__bg" aria-hidden="true">
      <canvas ref={dream} className={`bv-col__dream${ready ? ' is-ready' : ''}`} />
      <canvas ref={starsA} className="bv-col__stars" />
      <canvas ref={starsB} className="bv-col__stars bv-col__stars--b" />
      <div className="bv-col__grain" />
      <div className="bv-col__vignette" />
    </div>
  );
});

/** A cone of light from above onto a plinth, with dust turning in it. */
function Beam({ big = false }: { big?: boolean }) {
  return (
    <span className={`bv-col__beam${big ? ' bv-col__beam--big' : ''}`} aria-hidden="true">
      <span className="bv-col__beam-cone" />
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="bv-col__mote"
          style={{ left: `${m.x}%`, width: m.s, height: m.s, animationDelay: `${m.t}s`, animationDuration: `${m.d}s` } as CSSProperties}
        />
      ))}
    </span>
  );
}

function GiftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M3 7h18v4H3zM12 7v14" />
      <path d="M12 7c-1.5-3.5-5.5-3.5-5.5-1S10 7 12 7c1.5-3.5 5.5-3.5 5.5-1S14 7 12 7" />
    </svg>
  );
}

/** The gift is the point: a large tile, with one tick per piece found beside it. */
function Progress({ col }: { col: CollectionState }) {
  const complete = col.total > 0 && col.owned === col.total;
  return (
    <div className={`bv-col__progress${complete ? ' is-complete' : ''}`}>
      <span className="bv-col__seg-gift" aria-hidden="true">
        <GiftIcon />
      </span>
      <div className="bv-col__prog-text">
        <p className="bv-col__prog-title">{complete ? 'On track for the gift' : 'A gift for the full set'}</p>
        <div
          className="bv-col__segs"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={col.total}
          aria-valuenow={col.owned}
          aria-label={`${col.owned} of ${col.total} pieces found`}
        >
          {col.items.map((it, k) => (
            <span key={it.id} className={`bv-col__seg${col.found[it.id] ? ' is-on' : ''}`} style={{ animationDelay: `${0.5 + k * 0.08}s` }} />
          ))}
        </div>
        <p className="bv-col__count">
          <b>{col.owned}</b>
          <span>/{col.total}</span>
          <small>{complete ? 'pieces found' : 'pieces found so far'}</small>
        </p>
      </div>
    </div>
  );
}

function Collector({ col }: { col: CollectionState }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  if (col.name && !editing) {
    return (
      <div className="bv-col__who">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <span>
          Kept as <strong className="bv-col__who-name">{col.name}</strong> on every device
        </span>
        <button
          type="button"
          className="bv-col__link"
          onClick={() => {
            setDraft(col.name ?? '');
            setEditing(true);
          }}
        >
          Change
        </button>
      </div>
    );
  }
  return (
    <form
      className="bv-col__form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await col.setName(draft)) setEditing(false);
      }}
    >
      <div className="bv-col__form-row">
        <label htmlFor="bv-col-name" className="sr-only">
          Your name
        </label>
        <input
          id="bv-col-name"
          className="bv-col__input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={24}
          autoComplete="nickname"
          spellCheck={false}
          placeholder="Your name, to keep your pieces"
          aria-describedby="bv-col-name-help"
        />
        <button type="submit" className="bv-col__save" disabled={col.saving}>
          {col.saving ? 'Saving' : 'Save'}
        </button>
        {editing && (
          <button type="button" className="bv-col__link" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
      <p id="bv-col-name-help" className={`bv-col__form-help${col.error ? ' is-error' : ''}`} role={col.error ? 'alert' : undefined}>
        {col.error ?? 'No account needed: the same name finds your pieces on any device.'}
      </p>
    </form>
  );
}

/** A carousel position: a piece, or an empty plinth when `item` is null. */
interface Slot {
  key: string;
  item: CollectionItem | null;
  n: number;
}

interface Props {
  col: CollectionState;
  active: boolean;
  still: boolean;
  variants: Variants;
  /** Piece to focus, after a reveal. */
  focus?: string | null;
  onDown: () => void;
}

/** The section above the calendar: the pieces on a carousel of plinths; one click brings a piece forward. */
export const Collection = forwardRef<HTMLElement, Props>(function Collection({ col, active, still, variants, focus, onDown }, ref) {
  const [picked, setPicked] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const gallery = useRef<Gallery | null>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const swipe = useRef<{ id: number; x0: number; dx: number; step: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);
  const wheel = useRef({ acc: 0, until: 0 });
  const back = useRef<HTMLButtonElement>(null);

  const slots = useMemo<Slot[]>(
    () => [
      ...col.items.map((item, n) => ({ key: item.id, item, n })),
      ...Array.from({ length: GHOSTS }, (_, k) => ({ key: `ghost-${k}`, item: null, n: col.items.length + k })),
    ],
    [col.items],
  );
  const last = slots.length - 1;
  const move = useCallback((d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d))), [last]);

  // Once the pieces are known, the carousel opens on the latest one found.
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current || !col.loaded) return;
    placed.current = true;
    let at = 0;
    col.items.forEach((it, k) => {
      if (col.found[it.id]) at = k;
    });
    setIndex(at);
  }, [col.loaded, col.items, col.found]);

  // Coming from a reveal, the carousel turns to that piece and it is shown.
  useEffect(() => {
    if (!focus) return;
    const i = slots.findIndex((s) => s.item?.id === focus);
    if (i < 0) return;
    placed.current = true;
    setIndex(i);
    setPicked(focus);
    // Only a new focus request matters here; the slots are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const spotRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      // Not removed on unmount: the row spot and the focused spot share an id, and the getter skips detached ones.
      if (el) spots.current.set(id, el);
    },
    [],
  );

  // three.js loads with the section, not with the calendar.
  useEffect(() => {
    let disposed = false;
    import('./galleryEngine').then(({ createGallery }) => {
      if (disposed || !canvas.current) return;
      gallery.current = createGallery(
        canvas.current,
        (id) => {
          const el = spots.current.get(id);
          return el?.isConnected ? el : null;
        },
        () => view.current,
      );
    });
    return () => {
      disposed = true;
      gallery.current?.dispose();
      gallery.current = null;
    };
  }, []);

  const pieces = useMemo(() => col.items.map((it) => ({ id: it.id, url: it.model, owned: !!col.found[it.id] })), [col.items, col.found]);
  useEffect(() => {
    let alive = true;
    const apply = () => {
      if (!alive) return;
      if (!gallery.current) return void setTimeout(apply, 100);
      gallery.current.setPieces(pieces);
      gallery.current.setActive(active);
      gallery.current.setStill(still);
      gallery.current.setFocus(picked);
    };
    apply();
    return () => {
      alive = false;
    };
  }, [pieces, active, still, picked]);

  // Left and right arrows turn the carousel while no piece is in focus.
  useEffect(() => {
    if (!active || picked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      move(d);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [active, picked, move]);

  // Escape steps back out of the focused piece; focus goes to its back button.
  useEffect(() => {
    if (!picked) return;
    back.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPicked(null);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [picked]);

  // The carousel follows a finger or a mouse; letting go settles on the nearest plinth.
  const setDrag = (px: number) => track.current?.style.setProperty('--drag', `${px}px`);
  const onSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || swipe.current) return;
    const kids = track.current?.children;
    const step = kids && kids.length > 1 ? (kids[1] as HTMLElement).offsetLeft - (kids[0] as HTMLElement).offsetLeft : 160;
    swipe.current = { id: e.pointerId, x0: e.clientX, dx: 0, step, moved: false };
  };
  const onSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    s.dx = e.clientX - s.x0;
    if (!s.moved && Math.abs(s.dx) > 8) {
      s.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      track.current?.classList.add('is-dragging');
    }
    if (!s.moved) return;
    // Past either end the track resists.
    const at = index - s.dx / s.step;
    const over = at < 0 ? -at : at > last ? at - last : 0;
    setDrag(over ? s.dx - Math.sign(s.dx) * over * s.step * 0.7 : s.dx);
  };
  const onSwipeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    if (!s.moved) return;
    track.current?.classList.remove('is-dragging');
    setDrag(0);
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 0);
    const steps = Math.round(-s.dx / s.step) || (Math.abs(s.dx) > 40 ? -Math.sign(s.dx) : 0);
    move(steps);
  };
  const onWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const w = wheel.current;
    const now = performance.now();
    if (now < w.until) return;
    w.acc += e.deltaX;
    if (Math.abs(w.acc) > 50) {
      move(w.acc > 0 ? 1 : -1);
      w.acc = 0;
      w.until = now + 380;
    }
  };

  const item = picked ? col.items.find((it) => it.id === picked) : undefined;
  const itemIndex = item ? col.items.indexOf(item) : -1;
  const owned = item ? !!col.found[item.id] : false;
  const layout = still ? { duration: 0 } : { duration: 0.75, ease: EASE };
  const current = slots[index];
  const currentOwned = !!(current?.item && col.found[current.item.id]);

  /** Steps to the previous or next piece without leaving the close view. */
  const turn = (d: number) => {
    const k = itemIndex + d;
    const next = col.items[k];
    if (!next) return;
    setIndex(k);
    setPicked(next.id);
  };

  return (
    <motion.section
      ref={ref}
      id="collection"
      className={`bv-col${active ? ' is-active' : ''}${item ? ' is-focus' : ''}${still ? ' is-still' : ''}${currentOwned ? ' is-lit' : ''}`}
      aria-labelledby="bv-col-title"
      tabIndex={-1}
      inert={!active}
      variants={variants}
      initial={false}
    >
      <ColSky moving={active && !still} />

      <header className="bv-col__head">
        <p className="bv-col__eyebrow">Advent 2026</p>
        <h2 id="bv-col-title" className="bv-col__title">
          The Collection
        </h2>
        <p className="bv-col__lede">Pieces are hidden in many places. Find them all, and on Christmas Day you will receive a gift.</p>
        <Progress col={col} />
      </header>

      <div className="bv-col__hall">
        {!col.loaded && (
          <p className="bv-col__empty">
            <span className="bv-col__loader" aria-hidden="true" />
            Opening the cabinet…
          </p>
        )}

        {col.loaded && (
          <div className="bv-col__room">
            <div className="bv-col__carousel">
              <span className="bv-col__floor" aria-hidden="true" />
              <Beam />
              <button
                type="button"
                className="bv-col__nav bv-col__nav--prev"
                aria-label="Previous piece"
                disabled={index === 0}
                onClick={() => move(-1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>

              <div
                className="bv-col__view"
                ref={view}
                onPointerDown={onSwipeDown}
                onPointerMove={onSwipeMove}
                onPointerUp={onSwipeEnd}
                onPointerCancel={onSwipeEnd}
                onClickCapture={(e) => {
                  if (!swallowClick.current) return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onWheel={onWheel}
              >
                <ol ref={track} className="bv-col__track" style={{ ['--i' as string]: index } as CSSProperties} aria-label="Pieces">
                  {slots.map((s, k) => {
                    const style = { ['--d' as string]: Math.abs(k - index), ['--k' as string]: k } as CSSProperties;
                    const isCurrent = k === index;
                    if (!s.item) {
                      return (
                        <li key={s.key} className={`bv-col__piece is-ghost${isCurrent ? ' is-current' : ''}`} style={style}>
                          <button
                            type="button"
                            className="bv-col__pick"
                            tabIndex={Math.abs(k - index) > 1 ? -1 : 0}
                            onClick={() => setIndex(k)}
                            aria-label={`${pad(s.n)}: a piece still to come.`}
                            aria-current={isCurrent || undefined}
                          >
                            <span className="bv-col__plinth" aria-hidden="true" />
                            <span className="bv-col__ghost-mark" aria-hidden="true">
                              <svg viewBox="0 0 24 24">
                                <rect x="5" y="11" width="14" height="9" rx="2" />
                                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                              </svg>
                            </span>
                            <span className="bv-col__label" aria-hidden="true">
                              {pad(s.n)}
                            </span>
                          </button>
                        </li>
                      );
                    }
                    const it = s.item;
                    const has = !!col.found[it.id];
                    return (
                      <li
                        key={s.key}
                        className={`bv-col__piece ${has ? 'is-owned' : 'is-missing'}${isCurrent ? ' is-current' : ''}${picked === it.id ? ' is-picked' : ''}`}
                        style={style}
                      >
                        <button
                          type="button"
                          className="bv-col__pick"
                          tabIndex={Math.abs(k - index) > 1 ? -1 : 0}
                          onClick={() => (isCurrent ? setPicked(it.id) : setIndex(k))}
                          aria-label={`${pad(s.n)}: ${has ? it.title : 'unknown piece'}. ${isCurrent ? 'Look closer.' : 'Bring it to the centre.'}`}
                          aria-current={isCurrent || undefined}
                        >
                          <span className="bv-col__plinth" aria-hidden="true" />
                          {picked !== it.id && (
                            <motion.span
                              layoutId={`bv-piece-${it.id}`}
                              transition={layout}
                              ref={spotRef(it.id)}
                              className="bv-col__spot"
                              aria-hidden="true"
                            />
                          )}
                          <span className="bv-col__label" aria-hidden="true">
                            {pad(s.n)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <button
                type="button"
                className="bv-col__nav bv-col__nav--next"
                aria-label="Next piece"
                disabled={index === last}
                onClick={() => move(1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </div>

            <div className="bv-col__caption" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {current && (
                  <motion.div
                    key={current.key}
                    className="bv-col__caption-in"
                    initial={still ? false : { opacity: 0, y: 10, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: still ? 0 : 0.4, ease: EASE } }}
                    exit={{ opacity: 0, y: -6, filter: 'blur(4px)', transition: { duration: still ? 0 : 0.16 } }}
                  >
                    {current.item ? (
                      <>
                        <p className="bv-col__meta">
                          <span>No. {pad(current.n)}</span>
                          <span className={`bv-col__chip${currentOwned ? ' is-owned' : ''}`}>
                            {currentOwned ? `Found ${foundFmt.format(new Date(col.found[current.item.id]))}` : 'Not found yet'}
                          </span>
                        </p>
                        <h3 className="bv-col__caption-title">{currentOwned ? current.item.title : 'Unknown piece'}</h3>
                        {!currentOwned && <p className="bv-col__caption-hint">{current.item.hint}</p>}
                        <button type="button" className="bv-col__look" onClick={() => setPicked(current.item!.id)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="11" cy="11" r="6" />
                            <path d="M20 20l-4.5-4.5" />
                          </svg>
                          Look closer
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="bv-col__meta">
                          <span>No. {pad(current.n)}</span>
                          <span className="bv-col__chip is-soon">Still hidden</span>
                        </p>
                        <h3 className="bv-col__caption-title is-soon">Coming soon</h3>
                        <p className="bv-col__caption-hint">New pieces arrive over the coming days.</p>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="bv-col__dots" role="group" aria-label="Go to a piece">
              {slots.map((s, k) => (
                <button
                  key={s.key}
                  type="button"
                  className={`bv-col__dot${k === index ? ' is-current' : ''}${s.item && col.found[s.item.id] ? ' is-owned' : ''}${s.item ? '' : ' is-ghost'}`}
                  aria-label={`Piece ${pad(s.n)}`}
                  aria-current={k === index || undefined}
                  tabIndex={-1}
                  onClick={() => setIndex(k)}
                />
              ))}
            </div>
          </div>
        )}

        <AnimatePresence>
          {item && (
            <motion.div
              key="focus"
              className="bv-col__focus"
              role="group"
              aria-label={owned ? item.title : 'Unknown piece'}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: still ? 0 : 0.35 } }}
              onClick={(e) => {
                if (e.target === e.currentTarget) setPicked(null);
              }}
            >
              <div
                className="bv-col__focus-stage"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setPicked(null);
                }}
              >
                <Beam big />
                <motion.span
                  className="bv-col__plinth bv-col__plinth--big"
                  aria-hidden="true"
                  initial={still ? false : { scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, transition: { duration: 0.7, ease: EASE } }}
                />
                {/* Keyed by piece: turning remounts the spot, so the gallery never draws a stale or hidden element. */}
                <motion.span
                  key={item.id}
                  layoutId={`bv-piece-${item.id}`}
                  transition={layout}
                  ref={spotRef(item.id)}
                  className="bv-col__spot bv-col__spot--big"
                  data-no-swipe
                  tabIndex={0}
                  role="img"
                  aria-label={`${owned ? item.title : 'Unknown piece, in silhouette'}. Drag, or use the left and right arrow keys, to turn it.`}
                  onPointerDown={(e) => {
                    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
                    e.currentTarget.setPointerCapture(e.pointerId);
                    gallery.current?.drag(item.id, 0, 0);
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current;
                    if (!d || d.id !== e.pointerId) return;
                    gallery.current?.drag(item.id, e.clientX - d.x, e.clientY - d.y);
                    d.x = e.clientX;
                    d.y = e.clientY;
                  }}
                  onPointerUp={() => {
                    drag.current = null;
                    gallery.current?.release(item.id);
                  }}
                  onPointerCancel={() => {
                    drag.current = null;
                    gallery.current?.release(item.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                    e.preventDefault();
                    gallery.current?.nudge(item.id, e.key === 'ArrowLeft' ? -1 : 1);
                  }}
                />
                <p className="bv-col__drag" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M4 12h16" />
                  </svg>
                  Drag to turn
                </p>
              </div>

              <motion.div
                className="bv-col__card"
                initial={still ? false : { opacity: 0, x: 30, filter: 'blur(8px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)', transition: { delay: still ? 0 : 0.3, duration: 0.7, ease: EASE } }}
                exit={{ opacity: 0, x: 20, transition: { duration: 0.2 } }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={item.id}
                    className="bv-col__card-in"
                    initial={still ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: still ? 0 : 0.35, ease: EASE } }}
                    exit={{ opacity: 0, y: -6, transition: { duration: still ? 0 : 0.15 } }}
                  >
                    <p className="bv-col__meta">
                      <span>
                        No. {pad(itemIndex)} <i>of {pad(col.total - 1)}</i>
                      </span>
                      <span className={`bv-col__chip${owned ? ' is-owned' : ''}`}>{owned ? 'In your collection' : 'Not found yet'}</span>
                    </p>
                    <h3 className="bv-col__name">{owned ? item.title : 'Unknown piece'}</h3>
                    {owned ? (
                      <>
                        <p className="bv-col__desc">{item.description}</p>
                        <p className="bv-col__found">
                          <Sparkle size={14} halo={false} />
                          Found on {foundFmt.format(new Date(col.found[item.id]))}
                        </p>
                      </>
                    ) : (
                      <p className="bv-col__hint">
                        <span>Hint</span>
                        {item.hint}
                      </p>
                    )}
                  </motion.div>
                </AnimatePresence>
                <div className="bv-col__card-foot">
                  <button ref={back} type="button" className="bv-col__back" onClick={() => setPicked(null)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 12H5M11 6l-6 6 6 6" />
                    </svg>
                    All pieces
                  </button>
                  {col.items.length > 1 && (
                    <span className="bv-col__turn">
                      <button type="button" className="bv-col__nav bv-col__nav--sm" aria-label="Previous piece" disabled={itemIndex <= 0} onClick={() => turn(-1)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M15 6l-6 6 6 6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="bv-col__nav bv-col__nav--sm"
                        aria-label="Next piece"
                        disabled={itemIndex >= col.items.length - 1}
                        onClick={() => turn(1)}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                      </button>
                    </span>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="bv-col__foot">
        <Collector col={col} />
      </footer>

      <canvas ref={canvas} className="bv-col__gl" aria-hidden="true" />
      <SectionArrow dir="down" label="Go down to the calendar" onGo={onDown} />
    </motion.section>
  );
});
