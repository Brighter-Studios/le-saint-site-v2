import '@fontsource-variable/playfair-display/wght-italic.css';
import '@fontsource-variable/cormorant-garamond/wght.css';
import '@fontsource-variable/montserrat/wght.css';
import './advent2d.css';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Variants } from 'motion/react';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router';
import { type CalendarDay, DAY_COUNT, dayDate, splitDuration } from '../advent/calendar';
import { useCalendar, useOpened } from '../advent/useCalendar';
import ClickSpark, { type ClickSparkHandle } from '../components/bits/ClickSpark';
import Counter from '../components/bits/Counter';
import { Chalet } from './Chalet';
import { ChaletSign } from './ChaletSign';
import { Frame, Frost, Hills, Sky, SkySparkles } from './Decor';
import { MotionToggle, useMotionSetting, useSkipReplay, Weather } from './Motion';
import { Panel } from './Panel';
import { SparkleDefs } from './Sparkle';
import { StarGift } from './StarGift';
import { Tile, type TileState } from './Tile';
import { Title } from './Title';

const BASE = '';
const OPEN_MS = 720;
const COLS = 6;

const pad2 = { minDigits: 2, fontSize: '1em', fade: 0.25, intro: false } as const;

function Status({ next, now, open, online }: { next?: CalendarDay; now: number; open: number; online: boolean | null }) {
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

/** Both sections ride one strip; the blur peaks mid-way, like a fast camera pan. */
function slideVariants(reduce: boolean, from: string, to: string): Variants {
  const t = reduce
    ? { duration: 0 }
    : { y: { duration: SLIDE_S, ease: SLIDE_EASE }, filter: { duration: SLIDE_S, ease: 'easeInOut', times: [0, 0.45, 1] } };
  const blur = reduce ? 'blur(0px)' : ['blur(0px)', 'blur(14px)', 'blur(0px)'];
  return {
    calendar: { y: from, filter: blur, transition: t },
    chalet: { y: to, filter: blur, transition: t },
  };
}

const CAL_VARIANTS = (reduce: boolean) => slideVariants(reduce, '0%', '-100%');
const CHALET_VARIANTS = (reduce: boolean) => slideVariants(reduce, '100%', '0%');

/**
 * The document never scrolls: wheel, swipe and keys move between the calendar and the chalet instead.
 * Touch and keyboard can scroll the calendar on small screens; wheel gestures navigate sections.
 */
function useSectionNav(opts: {
  onChalet: boolean;
  disabled: boolean;
  scroller: React.RefObject<HTMLElement | null>;
  go: (to: 'calendar' | 'chalet') => void;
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

    const canScroll = (dir: 1 | -1, target: EventTarget | null) => {
      const el = state.current.scroller.current;
      if (state.current.onChalet || !el || !(target instanceof Node) || !el.contains(target)) return false;
      return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
    };

    const tryGo = (dir: 1 | -1) => {
      const { onChalet, disabled, go } = state.current;
      if (disabled || performance.now() < busyUntil) return false;
      if (dir > 0 && !onChalet) go('chalet');
      else if (dir < 0 && onChalet) go('calendar');
      else return false;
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

    let touch: { y: number; x: number; target: EventTarget | null } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      touch = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, target: e.target } : null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touch) return;
      const t = e.changedTouches[0];
      const dy = touch.y - t.clientY;
      const dx = touch.x - t.clientX;
      const start = touch;
      touch = null;
      if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
      const dir = dy > 0 ? 1 : -1;
      if (!canScroll(dir, start.target)) tryGo(dir);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable) return;
      const down = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey && !(el instanceof HTMLButtonElement));
      const up = e.key === 'PageUp' || e.key === 'ArrowUp';
      if (!down && !up) return;
      if (canScroll(down ? 1 : -1, state.current.scroller.current)) return;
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
  const { calendar, now, online, arrivals, nextLocked } = useCalendar();
  const { opened, markOpened } = useOpened();
  const match = useMatch(`${BASE}/jour/:n`);
  const onChalet = !!useMatch(`${BASE}/chalet`);
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const { motionOn, toggle: toggleMotion } = useMotionSetting(reduce);
  const slide = useRef<HTMLDivElement>(null);
  useSkipReplay(slide, motionOn);
  const spark = useRef<ClickSparkHandle>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const days = calendar.days;
  const routeN = match?.params.n ? Number(match.params.n) : null;
  const panelDay = routeN && days[routeN - 1]?.unlocked ? days[routeN - 1] : undefined;

  useEffect(() => {
    const title = document.title;
    const meta = document.querySelector('meta[name="theme-color"]');
    const color = meta?.getAttribute('content');
    document.title = 'Advent 2026 · Brighter';
    meta?.setAttribute('content', '#241d47');
    document.documentElement.classList.add('bv-root');
    return () => {
      document.title = title;
      if (color) meta?.setAttribute('content', color);
      document.documentElement.classList.remove('bv-root');
    };
  }, []);

  // A deep link to a day that is not open yet goes back to the calendar with a message.
  useEffect(() => {
    if (routeN === null || online !== true) return;
    const valid = Number.isInteger(routeN) && routeN >= 1 && routeN <= DAY_COUNT;
    if (!valid || !days[routeN - 1]?.unlocked) {
      setNotice(valid ? `Gift ${routeN} is not available yet.` : "This gift doesn't exist.");
      navigate('/', { replace: true });
    } else {
      markOpened(routeN);
    }
  }, [routeN, online, days, navigate, markOpened]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
  }, [notice]);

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
      setOpening(d.n);
      const star = d.n === 25;
      timers.current = [
        setTimeout(() => spark.current?.spark(rect.left + rect.width / 2, star ? rect.top + rect.height / 2 : rect.top), 180),
        setTimeout(() => {
          markOpened(d.n);
          setOpening(null);
          navigate(`${BASE}/jour/${d.n}`);
        }, OPEN_MS),
      ];
    },
    [opening, opened, motionOn, markOpened, navigate],
  );

  const close = useCallback(() => navigate('/'), [navigate]);

  const scroller = useRef<HTMLDivElement>(null);
  const chalet = useRef<HTMLElement>(null);
  const sign = useRef<HTMLButtonElement>(null);
  const goSection = useCallback(
    (to: 'calendar' | 'chalet') => {
      navigate(to === 'chalet' ? `${BASE}/chalet` : `${BASE}/`);
    },
    [navigate],
  );
  useSectionNav({ onChalet, disabled: !!panelDay || opening !== null, scroller, go: goSection });

  // Focus follows the section, so keyboard users land in the part they now see.
  // Compared with the last section rather than a first-run flag, so StrictMode's double effects do not steal focus.
  const shownSection = useRef(onChalet);
  useEffect(() => {
    if (shownSection.current === onChalet) return;
    shownSection.current = onChalet;
    (onChalet ? chalet.current : sign.current)?.focus({ preventScroll: true });
  }, [onChalet]);

  const calVariants = useMemo(() => CAL_VARIANTS(reduce), [reduce]);
  const chaletVariants = useMemo(() => CHALET_VARIANTS(reduce), [reduce]);
  const section = onChalet ? 'chalet' : 'calendar';
  const unlocked = useMemo(() => days.filter((d) => d.unlocked), [days]);
  const idx = panelDay ? unlocked.findIndex((d) => d.n === panelDay.n) : -1;
  const star = days[24];
  // The doors only show minutes: rounding up keeps their countdowns exact while sparing a render per second.
  const minute = Math.ceil(now / 60_000) * 60_000;

  return (
    <LayoutGroup>
      <motion.div className={`bv-page${reduce && !motionOn ? ' is-still' : ''}`} initial={false} animate={section}>
        <SparkleDefs />
        <motion.div
          ref={slide}
          className={`bv-slide ${motionOn ? 'is-moving' : 'is-still'}${panelDay || onChalet ? ' is-covered' : ''}`}
          variants={calVariants}
          inert={onChalet}
        >
          <Sky />
          <SkySparkles />
          <Weather />
          <Hills />
          <Frost />
          <Frame />
          <MotionToggle on={motionOn} onToggle={toggleMotion} />

          <motion.div ref={scroller} className="bv-scroll" layoutScroll>
            <main className="bv-main" id="contenu">
              <Title />
              <ol className="bv-grid" aria-label="Les 24 portes de l'avent">
                {days.slice(0, 24).map((d, i) => (
                  <Tile
                    key={d.n}
                    day={d}
                    state={stateOf(d)}
                    now={minute}
                    order={(i % COLS) + Math.floor(i / COLS)}
                    isNext={nextLocked?.n === d.n}
                    opening={opening === d.n}
                    panelOpen={panelDay?.n === d.n}
                    arrived={arrivals.includes(d.n)}
                    onActivate={activate}
                  />
                ))}
              </ol>
              <Status next={nextLocked} now={now} open={unlocked.length} online={online} />
              <p className="bv-tagline">
                <span className="bv-rule" />
                <span>24 days of Brighter</span>
                <span className="bv-rule bv-rule--r" />
              </p>
              {star && (
                <StarGift
                  day={star}
                  state={stateOf(star)}
                  now={minute}
                  opening={opening === 25}
                  panelOpen={panelDay?.n === 25}
                  arrived={arrivals.includes(25)}
                  onActivate={activate}
                />
              )}
            </main>
          </motion.div>
          <ChaletSign ref={sign} now={now} onGo={() => goSection('chalet')} />
        </motion.div>

        <Chalet
          ref={chalet}
          active={onChalet}
          still={reduce}
          now={now}
          variants={chaletVariants}
          onBack={() => goSection('calendar')}
          onEnter={() => setNotice('The chalet is almost ready. Come back in a little while.')}
        />

        <div className="bv-toasts" aria-live="polite">
          {notice && <p className="bv-toast">{notice}</p>}
        </div>

        <ClickSpark
          ref={spark}
          style={{ position: 'fixed', inset: 0, width: '100vw', height: '100dvh', pointerEvents: 'none', zIndex: 60 } as CSSProperties}
          sparkColor={['#ffffff', '#f6d2ff', '#c9a6ff', '#ff9fd8', '#a9c2ff']}
          sparkCount={16}
          sparkRadius={90}
          sparkSize={18}
          shape="star"
          gravity={0.25}
          duration={900}
          glow={1}
          ring
        />

        <AnimatePresence>
          {panelDay && (
            <Panel
              key="panel"
              day={panelDay}
              prev={idx > 0 ? unlocked[idx - 1] : undefined}
              next={idx >= 0 && idx < unlocked.length - 1 ? unlocked[idx + 1] : undefined}
              onClose={close}
              onGo={(d) => {
                markOpened(d.n);
                navigate(`${BASE}/jour/${d.n}`, { replace: true });
              }}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}
