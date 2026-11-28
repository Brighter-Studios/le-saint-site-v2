import { AnimatePresence, LayoutGroup, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router';
import ClickSpark, { type ClickSparkHandle } from '../components/bits/ClickSpark';
import Magnet from '../components/bits/Magnet';
import { Fireplace } from '../scene/Fireplace';
import { NightWindow } from '../scene/NightWindow';
import { Tree } from '../scene/Tree';
import { type CalendarDay, DAY_COUNT } from './calendar';
import { DayPanel } from './DayPanel';
import { Countdown, Sign, SoundToggle } from './Hud';
import { Present, type PresentState } from './Present';
import { useCalendar, useOpened } from './useCalendar';
import { ZONES } from './wrapping';

const UNWRAP_MS = 620;

export function Chalet() {
  const { calendar, now, online, arrivals, nextLocked } = useCalendar();
  const { opened, markOpened } = useOpened();
  const match = useMatch('/jour/:n');
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const spark = useRef<ClickSparkHandle>(null);
  const [unwrapping, setUnwrapping] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const days = calendar.days;
  const routeN = match?.params.n ? Number(match.params.n) : null;
  const panelDay = routeN && days[routeN - 1]?.unlocked ? days[routeN - 1] : undefined;

  // A deep link to a day that is not open yet goes back to the room with a message.
  useEffect(() => {
    if (routeN === null || online === null) return;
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
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const stateOf = useCallback(
    (d: CalendarDay): PresentState => (!d.unlocked ? 'locked' : opened.includes(d.n) ? 'opened' : 'ready'),
    [opened],
  );

  const activate = useCallback(
    (d: CalendarDay, rect: DOMRect) => {
      if (unwrapping !== null) return;
      if (opened.includes(d.n) || reduce) {
        markOpened(d.n);
        navigate(`/jour/${d.n}`);
        return;
      }
      setUnwrapping(d.n);
      setTimeout(() => {
        spark.current?.spark(rect.left + rect.width / 2, rect.top + rect.height * 0.3);
      }, 140);
      setTimeout(() => {
        markOpened(d.n);
        setUnwrapping(null);
        navigate(`/jour/${d.n}`);
      }, UNWRAP_MS);
    },
    [unwrapping, opened, reduce, markOpened, navigate],
  );

  const close = useCallback(() => navigate('/'), [navigate]);

  const unlocked = useMemo(() => days.filter((d) => d.unlocked), [days]);
  const idx = panelDay ? unlocked.findIndex((d) => d.n === panelDay.n) : -1;

  const render = (n: number) => {
    const d = days[n - 1];
    return (
      <Present
        key={n}
        day={d}
        state={stateOf(d)}
        now={now}
        unwrapping={unwrapping === n}
        panelOpen={panelDay?.n === n}
        arrived={arrivals.includes(n)}
        onActivate={activate}
      />
    );
  };

  return (
    <LayoutGroup>
      <main className="room" id="contenu">
        <div className="room__glow" aria-hidden="true" />
        <div className="room__wall">
          <div className="room__top">
            <Sign />
            <div className="room__hud">
              <Countdown next={nextLocked} now={now} total={DAY_COUNT} open={unlocked.length} />
              <SoundToggle />
            </div>
          </div>
          <div className="room__scene">
            <div className="room__hearth">
              <Fireplace mantel={ZONES.mantel.map(render)} />
            </div>
            <div className="room__window">
              <NightWindow />
            </div>
            <div className="room__tree">
              <Tree
                pile={
                  <>
                    <div className="pile-row pile-row--back">{ZONES.pileBack.map(render)}</div>
                    <div className="pile-row pile-row--front">
                      {ZONES.pileFront.slice(0, 2).map(render)}
                      <Magnet padding={40} magnetStrength={4} maxOffset={10} tilt={4} wrapperClassName="present-magnet" disabled={!!reduce}>
                        {render(25)}
                      </Magnet>
                      {ZONES.pileFront.slice(2).map(render)}
                    </div>
                  </>
                }
              />
            </div>
          </div>
        </div>
        <div className="room__floor">
          <div className="rug">{ZONES.floor.map(render)}</div>
        </div>
        {online === false && (
          <p className="room__offline" role="status">
            Le chalet n'arrive pas à joindre le serveur des cadeaux. Les cadeaux restent fermés en attendant ; recharge la page dans un moment.
          </p>
        )}
      </main>

      <div className="toast-region" aria-live="polite">
        {notice && <p className="toast">{notice}</p>}
      </div>

      <ClickSpark
        ref={spark}
        className="spark-layer"
        style={{ position: 'fixed', inset: 0, width: '100vw', height: '100dvh', pointerEvents: 'none', zIndex: 60 }}
        sparkColor={['#ffd27a', '#fff4c9', '#f3a6ee', '#ffb347']}
        sparkCount={14}
        sparkRadius={70}
        sparkSize={16}
        shape="star"
        gravity={0.6}
        duration={700}
        glow={0.8}
      />

      <AnimatePresence>
        {panelDay && (
          <DayPanel
            key="panel"
            day={panelDay}
            prev={idx > 0 ? unlocked[idx - 1] : undefined}
            next={idx >= 0 && idx < unlocked.length - 1 ? unlocked[idx + 1] : undefined}
            onClose={close}
            onGo={(d) => {
              markOpened(d.n);
              navigate(`/jour/${d.n}`, { replace: true });
            }}
          />
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}
