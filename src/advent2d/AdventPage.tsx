import '@fontsource-variable/playfair-display/wght-italic.css';
import '@fontsource-variable/cormorant-garamond/wght.css';
import '@fontsource-variable/montserrat/wght.css';
import './advent2d.css';
import { AnimatePresence, LayoutGroup, useReducedMotion } from 'motion/react';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router';
import { type CalendarDay, DAY_COUNT, dayDate, splitDuration } from '../advent/calendar';
import { useCalendar, useOpened } from '../advent/useCalendar';
import ClickSpark, { type ClickSparkHandle } from '../components/bits/ClickSpark';
import Counter from '../components/bits/Counter';
import { Frame, Frost, Hills, Sky, SkySparkles } from './Decor';
import { Panel } from './Panel';
import type { Pointer } from './sky';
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
        Le serveur des cadeaux ne répond pas. Tout reste fermé en attendant ; recharge la page dans un moment.
      </p>
    );
  }
  if (!next) {
    return (
      <p className="bv-status">
        <span className="bv-status__label">Joyeux Noël</span>
        <span className="bv-status__dot" aria-hidden="true" />
        <span>Les 25 cadeaux sont arrivés</span>
      </p>
    );
  }
  const { d, h, m, s } = splitDuration(Date.parse(next.unlockAt) - now);
  return (
    <div className="bv-status" role="timer" aria-live="off">
      <span className="bv-status__label">{next.n === 1 ? 'Ouverture le 1er décembre' : next.n === 25 ? 'Noël' : `Prochain · ${dayDate(next)}`}</span>
      <span className="bv-status__dot" aria-hidden="true" />
      <span className="sr-only">{`dans ${d} jours ${h} heures ${m} minutes`}</span>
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

/** Smoothed pointer for the parallax layers, written to CSS variables and read by the sky canvas. */
function useParallax(root: React.RefObject<HTMLDivElement | null>, still: boolean) {
  const pointer = useMemo<Pointer>(() => ({ x: 0, y: 0 }), []);
  useEffect(() => {
    if (still) return;
    const target = { x: 0, y: 0 };
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target.x = (e.clientX / innerWidth) * 2 - 1;
      target.y = (e.clientY / innerHeight) * 2 - 1;
    };
    const loop = () => {
      const dx = target.x - pointer.x;
      const dy = target.y - pointer.y;
      // Writing the variables restyles every layer that reads them: skip it once the pointer has settled.
      if (Math.abs(dx) + Math.abs(dy) < 0.0008) {
        raf = requestAnimationFrame(loop);
        return;
      }
      pointer.x += dx * 0.045;
      pointer.y += dy * 0.045;
      const el = root.current;
      if (el) {
        el.style.setProperty('--px', pointer.x.toFixed(4));
        el.style.setProperty('--py', pointer.y.toFixed(4));
      }
      raf = requestAnimationFrame(loop);
    };
    addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [pointer, root, still]);
  return pointer;
}

export default function AdventPage() {
  const { calendar, now, online, arrivals, nextLocked } = useCalendar();
  const { opened, markOpened } = useOpened();
  const match = useMatch(`${BASE}/jour/:n`);
  const navigate = useNavigate();
  const reduce = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const spark = useRef<ClickSparkHandle>(null);
  const pointer = useParallax(root, reduce);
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
      setNotice(valid ? `Le cadeau du ${routeN} n'est pas encore arrivé.` : "Ce cadeau n'existe pas.");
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
      if (opened.includes(d.n) || reduce) {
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
    [opening, opened, reduce, markOpened, navigate],
  );

  const close = useCallback(() => navigate('/'), [navigate]);
  const unlocked = useMemo(() => days.filter((d) => d.unlocked), [days]);
  const idx = panelDay ? unlocked.findIndex((d) => d.n === panelDay.n) : -1;
  const star = days[24];

  return (
    <LayoutGroup>
      <div ref={root} className={`bv-page${reduce ? ' is-still' : ''}`}>
        <SparkleDefs />
        <Sky pointer={pointer} still={reduce} />
        <SkySparkles />
        <Hills />
        <Frost />
        <Frame />

        <main className="bv-main" id="contenu">
          <Title />
          <ol className="bv-grid" aria-label="Les 24 portes de l'avent">
            {days.slice(0, 24).map((d, i) => (
              <Tile
                key={d.n}
                day={d}
                state={stateOf(d)}
                now={now}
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
              now={now}
              opening={opening === 25}
              panelOpen={panelDay?.n === 25}
              arrived={arrivals.includes(25)}
              onActivate={activate}
            />
          )}
        </main>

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
      </div>
    </LayoutGroup>
  );
}
