import '@fontsource-variable/playfair-display/wght-italic.css';
import '@fontsource-variable/cormorant-garamond/wght.css';
import '@fontsource-variable/montserrat/wght.css';
import './advent2d.css';
import './buttons.css';
import './stage.css';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Variants } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router';
import { type CalendarDay, DAY_COUNT, dayDate, splitDuration } from '../advent/calendar';
import { useCollection } from '../advent/collection';
import { loadDay } from '../advent/loadDay';
import { useCalendar, useOpened } from '../advent/useCalendar';
import { isSkipped, OVERRIDE, PAUSED, pauseOf } from '../advent/stage';
import Counter from '../components/bits/Counter';
import { About, AboutButton, useAbout } from './About';
import { AdventMenu } from './AdventMenu';
import { Chalet } from './Chalet';
import { CollectReveal } from './CollectReveal';
import { Collection } from './Collection';
import { ChaletSign } from './ChaletSign';
import { Frame, Frost, Hills, Sky } from './Decor';
import { MotionToggle, useMotionSetting, useSkipReplay, Weather } from './Motion';
import { Opening } from './Opening';
import { Panel } from './Panel';
import { SectionArrow } from './SectionArrow';
import { SparkleDefs } from './Sparkle';
import { StarGift } from './StarGift';
import { Tile, type TileState } from './Tile';
import { Title } from './Title';

/** The secret room stays out of the main bundle until day 3. */
const SecretLayer = lazy(() => import('./day3/SecretLayer'));

const BASE = '/advent';
const COLS = 6;

const pad2 = { minDigits: 2, fontSize: '1em', fade: 0.25, intro: false } as const;

function Status({ next, now, open, online }: { next?: CalendarDay; now: number; open: number; online: boolean | null }) {
  // While paused there is no countdown; only an outage is said.
  if (PAUSED && online !== false) return null;
  if (online === false) {
    return (
      <p className="bv-status bv-status--off" role="status">
        The gift server is unavailable. Everything will stay locked for now; refresh the page in a moment.
      </p>
    );
  }
  if (!next) {
    return (
      <p className="bv-status">
        <span className="bv-status__label">Merry Christmas</span>
        <span className="bv-status__dot" aria-hidden="true" />
        <span>All 25 gifts have arrived</span>
      </p>
    );
  }
  const { d, h, m, s } = splitDuration(Date.parse(next.unlockAt) - now);
  return (
    <div className="bv-status" role="timer" aria-live="off">
      <span className="bv-status__label">
        {next.n === 1 ? 'Opens on December 1' : next.n === 25 ? 'Christmas' : `Next · ${dayDate(next)}`}
      </span>
      <span className="bv-status__dot" aria-hidden="true" />
      <span className="sr-only">{`in ${d} days ${h} hours ${m} minutes`}</span>
      <span className="bv-status__clock" aria-hidden="true">
        {d > 0 && (
          <span className="bv-status__days">
            {d}
            <small>j</small>
          </span>
        )}
        <Counter value={h} {...pad2} />
        <span className="bv-status__sep">:</span>
        <Counter value={m} {...pad2} />
        <span className="bv-status__sep">:</span>
        <Counter value={s} {...pad2} />
      </span>
      <span className="bv-status__dot" aria-hidden="true" />
      <span className="bv-status__count">
        {open}/{DAY_COUNT}
      </span>
    </div>
  );
}

const SLIDE_S = 0.82;
const SLIDE_EASE = [0.76, 0, 0.18, 1] as const;

type Section = 'collection' | 'calendar' | 'chalet';
/** Top to bottom. */
const SECTIONS: Section[] = ['collection', 'calendar', 'chalet'];
const PATHS: Record<Section, string> = { collection: `${BASE}/collection`, calendar: `${BASE}/`, chalet: `${BASE}/chalet` };

/** The sections ride one strip; the blur peaks mid-way, like a fast camera pan. */
function slideVariants(reduce: boolean, home: Section): Variants {
  const t = reduce
    ? { duration: 0 }
    : { y: { duration: SLIDE_S, ease: SLIDE_EASE }, filter: { duration: SLIDE_S, ease: 'easeInOut', times: [0, 0.45, 1] } };
  const blur = reduce ? 'blur(0px)' : ['blur(0px)', 'blur(14px)', 'blur(0px)'];
  const at = SECTIONS.indexOf(home);
  return Object.fromEntries(SECTIONS.map((s, i) => [s, { y: `${(at - i) * 100}%`, filter: blur, transition: t }]));
}

/**
 * The document never scrolls: wheel, swipe and keys move between the sections instead.
 */
function useSectionNav(opts: {
  section: Section;
  sections: Section[];
  disabled: boolean;
  scroller: React.RefObject<HTMLElement | null>;
  go: (to: Section) => void;
}) {
  const state = useRef(opts);
  useEffect(() => {
    state.current = opts;
  });

  useEffect(() => {
    let busyUntil = 0;
    // One wheel gesture (including trackpad inertia) moves at most one section.
    let lastWheel = 0;
    let acc = 0;
    let spent = false;

    const tryGo = (dir: 1 | -1) => {
      const { section, sections, disabled, go } = state.current;
      if (disabled || performance.now() < busyUntil) return false;
      const to = sections[sections.indexOf(section) + dir];
      if (!to) return false;
      go(to);
      busyUntil = performance.now() + SLIDE_S * 1000;
      return true;
    };

    const onWheel = (e: WheelEvent) => {
      if (state.current.disabled || e.ctrlKey) return;
      if (state.current.scroller.current?.contains(e.target as Node)) e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 180) {
        acc = 0;
        spent = false;
      }
      lastWheel = now;
      if (spent) return;
      acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (Math.abs(acc) > 40 && tryGo(acc > 0 ? 1 : -1)) spent = true;
    };

    let touch: { y: number; x: number } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      // Turning a 3D piece is not a swipe.
      if ((e.target as Element | null)?.closest?.('.bv-model, [data-no-swipe]')) {
        touch = null;
        return;
      }
      const t = e.touches[0];
      touch = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touch) return;
      const t = e.changedTouches[0];
      const dy = touch.y - t.clientY;
      const dx = touch.x - t.clientX;
      touch = null;
      if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
      const dir = dy > 0 ? 1 : -1;
      tryGo(dir);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable) return;
      const down = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey && !(el instanceof HTMLButtonElement));
      const up = e.key === 'PageUp' || e.key === 'ArrowUp';
      if (!down && !up) return;
      if (tryGo(down ? 1 : -1)) e.preventDefault();
    };

    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchend', onTouchEnd, { passive: true });
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('wheel', onWheel);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchend', onTouchEnd);
      removeEventListener('keydown', onKey);
    };
  }, []);
}

export default function AdventPage() {
  const { calendar, now, online, arrivals, nextLocked: liveNext } = useCalendar();
  // While paused, the next door is not counted down.
  const nextLocked = PAUSED ? undefined : liveNext;
  const match = useMatch(`${BASE}/jour/:n`);
  const onChalet = !!useMatch(`${BASE}/chalet`);
  const onCollection = !!useMatch(`${BASE}/collection`);
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  // A paused calendar starts still; the visitor's own choice still wins.
  const { motionOn, toggle: toggleMotion } = useMotionSetting(reduce || PAUSED);
  const slide = useRef<HTMLDivElement>(null);
  useSkipReplay(slide, motionOn);
  const [opening, setOpening] = useState<{ n: number; origin: DOMRect; burst: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [secret, setSecret] = useState(false);
  const about = useAbout(!!match);

  // While paused, the closed days read as locked whatever the server says; so do the days skipped (no content).
  const days = useMemo(
    () =>
      calendar.days.map((d) =>
        d.n === 5 ? { ...d, title: 'Pirate Shop Token' } : d,
      ).map((d) =>
        OVERRIDE
          ? { ...d, unlocked: true }
          : pauseOf(d.n)
            ? { ...d, unlocked: false, ready: false }
            : isSkipped(d)
              ? { ...d, unlocked: false, skipped: true }
              : d,
      ),
    [calendar.days],
  );
  // The collection appears with day 2.
  const collectionOpen = !!days[1]?.unlocked;
  const col = useCollection(collectionOpen);
  const { earnDay, earnEvent } = col;
  // Opened doors follow the collector name, once one is set.
  const { opened, markOpened } = useOpened(col.name);
  const [colFocus, setColFocus] = useState<string | null>(null);
  const section: Section = onChalet ? 'chalet' : onCollection && collectionOpen ? 'collection' : 'calendar';
  const sections = useMemo(() => SECTIONS.filter((s) => s !== 'collection' || collectionOpen), [collectionOpen]);
  const routeN = match?.params.n ? Number(match.params.n) : null;
  const panelDay = routeN && days[routeN - 1]?.unlocked ? days[routeN - 1] : undefined;
  // The secret room opens with day 3, on the server's word.
  const secretOpen = !!days[2]?.unlocked;

  useEffect(() => {
    const title = document.title;
    const meta = document.querySelector('meta[name="theme-color"]');
    const color = meta?.getAttribute('content');
    document.title = 'Advent 2026 · Brighter';
    meta?.setAttribute('content', PAUSED ? '#3a0a16' : '#241d47');
    document.documentElement.classList.add('bv-root');
    if (PAUSED) document.documentElement.classList.add('bv-paused');
    return () => {
      document.title = title;
      if (color) meta?.setAttribute('content', color);
      document.documentElement.classList.remove('bv-root', 'bv-paused');
    };
  }, []);

  // A deep link to a day that is not open yet goes back to the calendar with a message.
  useEffect(() => {
    if (routeN === null || online !== true) return;
    const valid = Number.isInteger(routeN) && routeN >= 1 && routeN <= DAY_COUNT;
    if (!valid || !days[routeN - 1]?.unlocked) {
      setNotice(
        !valid
          ? "This gift doesn't exist."
          : PAUSED && pauseOf(routeN)
            ? 'The calendar is temporarily unavailable.'
            : days[routeN - 1]?.skipped
              ? `Gift ${routeN} is not available.`
            : `Gift ${routeN} is not available yet.`,
      );
      navigate(`${BASE}/`, { replace: true });
    } else {
      markOpened(routeN);
      earnDay(routeN);
    }
  }, [routeN, online, days, navigate, markOpened, earnDay]);

  useEffect(() => {
    if (onCollection && online === true && !collectionOpen) {
      setNotice('The collection opens on December 2.');
      navigate(`${BASE}/`, { replace: true });
    }
  }, [onCollection, online, collectionOpen, navigate]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  // Leaving the day, even while the dust is still settling, ends its opening.
  useEffect(() => {
    if (routeN === null) setOpening(null);
  }, [routeN]);

  const stateOf = useCallback(
    (d: CalendarDay): TileState => (!d.unlocked ? 'locked' : opened.includes(d.n) ? 'opened' : 'ready'),
    [opened],
  );

  const activate = useCallback(
    (d: CalendarDay, rect: DOMRect) => {
      if (opening !== null) return;
      if (opened.includes(d.n) || !motionOn) {
        markOpened(d.n);
        navigate(`${BASE}/jour/${d.n}`);
        return;
      }
      // Fetched while the door charges, so the gift is there when it bursts. The panel reports failures.
      if (d.ready) loadDay(d).catch(() => {});
      setOpening({ n: d.n, origin: rect, burst: false });
    },
    [opening, opened, motionOn, markOpened, navigate],
  );

  const burst = useCallback(() => {
    if (!opening) return;
    markOpened(opening.n);
    setOpening({ ...opening, burst: true });
    navigate(`${BASE}/jour/${opening.n}`);
  }, [opening, markOpened, navigate]);
  const endOpening = useCallback(() => setOpening(null), []);

  const close = useCallback(() => navigate(`${BASE}/`), [navigate]);

  const scroller = useRef<HTMLDivElement>(null);
  const chalet = useRef<HTMLElement>(null);
  const collection = useRef<HTMLElement>(null);
  const sign = useRef<HTMLButtonElement>(null);
  const goSection = useCallback((to: Section) => navigate(PATHS[to]), [navigate]);
  // A new piece waits for the day panel to close, then takes the whole screen.
  const reveal = !panelDay && !opening && !menuOpen && !about.shown ? col.reveal : null;
  useSectionNav({ section, sections, disabled: !!panelDay || opening !== null || menuOpen || about.shown || secret || !!reveal, scroller, go: goSection });

  // Focus follows the section, so keyboard users land in the part they now see.
  // Compared with the last section rather than a first-run flag, so StrictMode's double effects do not steal focus.
  const shownSection = useRef(section);
  useEffect(() => {
    if (shownSection.current === section) return;
    shownSection.current = section;
    (section === 'chalet' ? chalet.current : section === 'collection' ? collection.current : sign.current)?.focus({ preventScroll: true });
  }, [section]);

  // The canvas and SVG animations stop with the CSS ones: motion off, a day panel on top, or another section in view.
  const alive = motionOn && !panelDay && section === 'calendar';
  const calVariants = useMemo(() => slideVariants(reduce, 'calendar'), [reduce]);
  const chaletVariants = useMemo(() => slideVariants(reduce, 'chalet'), [reduce]);
  const colVariants = useMemo(() => slideVariants(reduce, 'collection'), [reduce]);
  const unlocked = useMemo(() => days.filter((d) => d.unlocked), [days]);
  const openedDays = useMemo(() => unlocked.filter((d) => opened.includes(d.n)), [unlocked, opened]);
  const prevOpened = panelDay ? openedDays.filter((d) => d.n < panelDay.n).at(-1) : undefined;
  const nextOpened = panelDay ? openedDays.find((d) => d.n > panelDay.n) : undefined;
  const star = days[24];
  // The doors only show minutes: rounding up keeps their countdowns exact while sparing a render per second.
  const minute = Math.ceil(now / 60_000) * 60_000;

  return (
    <LayoutGroup>
      <motion.div className={`bv-page${reduce && !motionOn ? ' is-still' : ''}${opening && !opening.burst ? ' is-charging' : ''}`} initial={false} animate={section}>
        <SparkleDefs />
        <motion.div
          ref={slide}
          className={`bv-slide ${motionOn ? 'is-moving' : 'is-still'}${panelDay || section !== 'calendar' ? ' is-covered' : ''}`}
          variants={calVariants}
          inert={section !== 'calendar'}
        >
          <Sky moving={alive} />
          <Weather />
          <Hills moving={alive} />
          <Frost />
          <Frame />
          {PAUSED && <div className="bv-stage-tint" aria-hidden="true" />}
          <div className="bv-tools">
            {collectionOpen && (
              <button type="button" className="bv-col-btn" onClick={() => goSection('collection')}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 10 8 6l4 4" />
                </svg>
                <span>Collection</span>
                <span className="bv-col-btn__count">
                  {col.owned}/{col.total}
                </span>
              </button>
            )}
            <AboutButton onOpen={about.show} />
            <MotionToggle on={motionOn} onToggle={toggleMotion} />
          </div>

          <motion.div ref={scroller} className="bv-scroll">
            <main className="bv-main" id="contenu">
              <Title />
              {PAUSED && (
                <p className="bv-stage-banner" role="status">
                  <strong>Maintenance</strong>
                  <span>Le calendrier est temporairement indisponible.</span>
                </p>
              )}
              <ol className="bv-grid" aria-label="Les 24 portes de l'avent">
                {days.slice(0, 24).map((d, i) => (
                  <Tile
                    key={d.n}
                    day={d}
                    state={stateOf(d)}
                    now={minute}
                    order={(i % COLS) + Math.floor(i / COLS)}
                    isNext={nextLocked?.n === d.n}
                    opening={opening?.n === d.n}
                    panelOpen={panelDay?.n === d.n}
                    arrived={arrivals.includes(d.n)}
                    onActivate={activate}
                  />
                ))}
              </ol>
              <Status next={nextLocked} now={now} open={unlocked.length} online={online} />
              {star && (
                <StarGift state={stateOf(star)} />
              )}
            </main>
          </motion.div>
          <SectionArrow dir="down" label="Go down to the Cabin" onGo={() => goSection('chalet')} />
          <ChaletSign ref={sign} now={now} onGo={() => goSection('chalet')} />
        </motion.div>

        {collectionOpen && (
          <Collection
            ref={collection}
            col={col}
            active={section === 'collection'}
            still={!motionOn}
            variants={colVariants}
            focus={colFocus}
            onDown={() => goSection('calendar')}
          />
        )}

        <Chalet
          ref={chalet}
          active={section === 'chalet'}
          still={reduce}
          now={now}
          variants={chaletVariants}
          onBack={() => goSection('calendar')}
          onEnter={() => setNotice('The chalet is almost ready. Come back in a little while.')}
        />

        {!panelDay && (
          <AdventMenu
            section={section}
            collection={collectionOpen}
            owned={col.owned}
            total={col.total}
            toOpen={unlocked.filter((d) => !opened.includes(d.n)).length}
            left={DAY_COUNT - days.filter((d) => opened.includes(d.n)).length}
            reduce={reduce && !motionOn}
            still={!motionOn}
            onOpenChange={setMenuOpen}
          />
        )}

        <div className="bv-toasts" aria-live="polite">
          {notice && <p className="bv-toast">{notice}</p>}
        </div>

        <AnimatePresence>
          {panelDay && (
            <Panel
              key="panel"
              day={panelDay}
              burst={opening?.n === panelDay.n}
              prev={prevOpened}
              next={nextOpened}
              onClose={close}
              onGo={(d) => {
                if (!d.unlocked || !opened.includes(d.n)) return;
                navigate(`${BASE}/jour/${d.n}`, { replace: true });
              }}
            />
          )}
        </AnimatePresence>

        {opening && <Opening key={opening.n} n={opening.n} origin={opening.origin} onBoom={burst} onDone={endOpening} />}

        <AnimatePresence>
          {reveal && (
            <CollectReveal
              key={reveal.id}
              item={reveal}
              still={!motionOn}
              unsaved={!col.name}
              onSee={() => {
                setColFocus(reveal.id);
                col.dismissReveal();
                goSection('collection');
              }}
              onClose={col.dismissReveal}
            />
          )}
        </AnimatePresence>

        {secretOpen && (
          <Suspense fallback={null}>
            <SecretLayer active={!opening} still={!motionOn} onOpenChange={setSecret} onEvent={earnEvent} />
          </Suspense>
        )}

        <AnimatePresence onExitComplete={about.exited}>{about.open && !panelDay && <About key="about" onClose={about.hide} />}</AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}
