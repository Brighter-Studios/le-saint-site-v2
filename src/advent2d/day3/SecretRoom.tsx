import './secretRoom.css';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { API } from '../../advent/calendar';
import { rememberUnlock, savedCollectorName } from '../../advent/collection';
import { mountGradientASCII } from './gradientAscii';
import { complete, cwdLabel, HELP, runShell, type RowKind, type Term } from './secretShell';

const KONAMI = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
  'enter',
];
/** On a phone the same arrows are swipes, and B A Enter becomes a triple tap. */
const SWIPES = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right'];
export const KONAMI_STEPS = KONAMI.length;
const IDLE_MS = 8000;
const TAP_GAP_MS = 800;
const SWIPE_MIN = 32;
const TAP_SLOP = 20;

export interface Wave {
  id: number;
  /** 1 for B, 2 for A, 3 for Enter. */
  step: number;
}

/**
 * ↑↑↓↓←→←→ B A Enter, or on a touch screen the same swipes then three taps.
 * Anywhere on the page except in a text field. Returns how far along the code is (0 to 11, 0 after a pause) and the latest shockwave.
 */
export function useKonami(enabled: boolean, onTrigger: () => void) {
  const cb = useRef(onTrigger);
  const [shown, setShown] = useState(0);
  const [wave, setWave] = useState<Wave>({ id: 0, step: 0 });
  useEffect(() => {
    cb.current = onTrigger;
  });
  useEffect(() => {
    if (!enabled) return;
    let keys = 0;
    let touch = 0;
    let lastTap = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      setShown(Math.max(keys, touch));
      clearTimeout(idle);
      if (keys || touch)
        idle = setTimeout(() => {
          keys = touch = 0;
          setShown(0);
        }, IDLE_MS);
    };
    const typing = (e: Event) =>
      !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');
    // B, A and Enter (or the three taps) each send a shockwave out; the last one is the biggest.
    const pulse = (n: number) => n > SWIPES.length && setWave((w) => ({ id: w.id + 1, step: n - SWIPES.length }));
    const fire = () => {
      keys = touch = 0;
      sync();
      cb.current();
    };

    const onKey = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const key = e.key.toLowerCase();
      keys = key === KONAMI[keys] ? keys + 1 : key === KONAMI[0] ? 1 : 0;
      // The section arrows listen to the same keys: once the code is under way they stay out of it.
      if (keys > 1 && key.startsWith('arrow')) e.stopImmediatePropagation();
      pulse(keys);
      if (keys < KONAMI.length) return sync();
      e.preventDefault();
      fire();
    };

    // A thumb swipe is short, curved and slow: the thresholds are generous, a doubtful one is ignored rather than
    // breaking the code, and a swipe the browser takes over for scrolling still counts.
    let start: { x: number; y: number; t: number; lx: number; ly: number } | null = null;
    const buzz = (ms: number) => navigator.vibrate?.(ms);
    const onTouchStart = (e: TouchEvent) => {
      const el = e.target as Element | null;
      // Turning a 3D piece is not a swipe.
      if (e.touches.length !== 1 || el?.closest?.('.bv-model, [data-no-swipe]')) return void (start = null);
      const { clientX: x, clientY: y } = e.touches[0];
      start = { x, y, t: Date.now(), lx: x, ly: y };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (start && e.touches[0]) {
        start.lx = e.touches[0].clientX;
        start.ly = e.touches[0].clientY;
      }
    };
    const finish = (e: TouchEvent, cancelled: boolean) => {
      const from = start;
      start = null;
      const end = e.changedTouches[0];
      if (!from || typing(e)) return;
      const dx = (cancelled || !end ? from.lx : end.clientX) - from.x;
      const dy = (cancelled || !end ? from.ly : end.clientY) - from.y;
      const now = Date.now();
      if (!cancelled && Math.hypot(dx, dy) < TAP_SLOP && now - from.t < 450) {
        // A tap only counts once every swipe is done; it then keeps the page from reacting to it.
        if (touch < SWIPES.length) return;
        touch = now - lastTap > TAP_GAP_MS && touch > SWIPES.length ? 0 : touch;
        if (touch < SWIPES.length) return sync();
        lastTap = now;
        touch++;
        e.preventDefault();
        pulse(touch);
        buzz(touch < KONAMI_STEPS ? 12 : 40);
        if (touch < KONAMI_STEPS) return sync();
        return fire();
      }
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      // Too short, or too diagonal to tell: neither a step nor a mistake.
      if (Math.max(ax, ay) < SWIPE_MIN || Math.max(ax, ay) < Math.min(ax, ay) * 1.25) return;
      // Up and down follow the page rather than the finger, as a scroll does: pulling the page down is "up".
      const dir = ay > ax ? (dy > 0 ? 'up' : 'down') : dx < 0 ? 'left' : 'right';
      const before = touch;
      touch = touch < SWIPES.length && dir === SWIPES[touch] ? touch + 1 : dir === SWIPES[0] ? 1 : 0;
      if (touch > before) buzz(8);
      if (touch > 1 && (dir === 'up' || dir === 'down')) e.stopImmediatePropagation();
      sync();
    };
    const onTouchEnd = (e: TouchEvent) => finish(e, false);
    const onTouchCancel = (e: TouchEvent) => finish(e, true);

    addEventListener('keydown', onKey, true);
    addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    addEventListener('touchmove', onTouchMove, { capture: true, passive: true });
    addEventListener('touchend', onTouchEnd, { capture: true, passive: false });
    addEventListener('touchcancel', onTouchCancel, { capture: true, passive: true });
    return () => {
      clearTimeout(idle);
      removeEventListener('keydown', onKey, true);
      removeEventListener('touchstart', onTouchStart, true);
      removeEventListener('touchmove', onTouchMove, true);
      removeEventListener('touchend', onTouchEnd, true);
      removeEventListener('touchcancel', onTouchCancel, true);
    };
  }, [enabled]);
  return { progress: enabled ? shown : 0, wave };
}

const GLYPHS = '01{}[]<>/\\|=+*#%@$&:;.?!~^ABCDEFabcdef';
const rnd = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

/** `reach` is how far in from each edge the wave travels, as a share of the screen's width. */
const WAVES = [
  { reach: 0.2, ms: 800, band: 70 },
  { reach: 0.32, ms: 950, band: 100 },
  { reach: 0.5, ms: 1500, band: 160 },
];
const CELL_W = 9;
const CELL_H = 15;

/** Terminal characters that sweep in from the left and right edges of the screen and fade. */
function Shockwave({ wave, still }: { wave: Wave; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<{ at: number; step: number }[]>([]);
  const raf = useRef(0);
  const run = useRef<() => void>(() => {});

  useEffect(() => {
    run.current = () => {
      const cv = canvas.current;
      const ctx = cv?.getContext('2d');
      if (!cv || !ctx) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = innerWidth;
      const h = innerHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const draw = (now: number) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        live.current = live.current.filter((x) => now - x.at < WAVES[x.step - 1].ms);
        ctx.font = `700 ${CELL_H - 2}px ui-monospace, Menlo, Consolas, monospace`;
        ctx.textBaseline = 'top';
        for (const { at, step } of live.current) {
          const { reach, ms, band } = WAVES[step - 1];
          const t = (now - at) / ms;
          const front = (1 - (1 - t) ** 3) * w * reach;
          const fade = (1 - t) ** 1.3;
          // Only the strips the wave has reached are visited, one on each edge, mirrored.
          const cols = Math.min(Math.ceil(w / 2 / CELL_W), Math.ceil(front / CELL_W) + 1);
          const rows = Math.ceil(h / CELL_H);
          for (let gy = 0; gy < rows; gy++) {
            // The front ripples a little along the edge.
            const ripple = Math.sin(gy * 0.33 + t * 14) * 7 * (1 - t);
            for (let gx = 0; gx < cols; gx++) {
              const d = gx * CELL_W + CELL_W / 2;
              const u = (front + ripple - d) / band;
              if (u < 0 || u > 1) continue;
              const a = fade * (1 - u) ** 1.4;
              if (a < 0.04 || Math.random() > 0.6 + 0.4 * (1 - u)) continue;
              ctx.fillStyle = u < 0.14 ? `rgb(240 235 255 / ${a * 0.7})` : `rgb(167 139 250 / ${a * 0.55})`;
              const py = gy * CELL_H;
              ctx.fillText(rnd(), gx * CELL_W, py);
              ctx.fillText(rnd(), w - (gx + 1) * CELL_W, py);
            }
          }
        }
        if (live.current.length) raf.current = requestAnimationFrame(draw);
        else ctx.clearRect(0, 0, w, h);
      };
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(draw);
    };
  });

  useEffect(() => {
    if (!wave.step || still) return;
    live.current.push({ at: performance.now(), step: wave.step });
    run.current();
  }, [wave, still]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return <canvas ref={canvas} className="bv-trail__wave" />;
}

/** Violet terminal characters creep in from both edges of the screen as the code advances, from the second arrow on. */
export function KonamiTrail({ progress, wave, still }: { progress: number; wave: Wave; still: boolean }) {
  const left = useRef<HTMLPreElement>(null);
  const right = useRef<HTMLPreElement>(null);
  const level = progress >= 2 ? progress - 1 : 0;
  useEffect(() => {
    if (!level) return;
    const cols = 34;
    const rows = Math.ceil(innerHeight / 15) + 1;
    const paint = () => {
      for (const el of [left.current, right.current]) {
        if (!el) continue;
        let out = '';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) out += Math.random() < 0.9 ? rnd() : ' ';
          out += '\n';
        }
        el.textContent = out;
      }
    };
    paint();
    if (still) return;
    const id = setInterval(paint, 110);
    return () => clearInterval(id);
  }, [level, still]);
  return (
    <>
      <div
        className={`bv-trail${level ? ' is-on' : ''}`}
        style={{ '--lvl': level } as React.CSSProperties}
        aria-hidden="true"
      >
        <pre ref={left} className="bv-trail__side bv-trail__side--l" />
        <pre ref={right} className="bv-trail__side bv-trail__side--r" />
      </div>
      <Shockwave wave={wave} still={still} />
    </>
  );
}

const BANNER = String.raw` ____  _____ ____ ____  _____ _____
/ ___|| ____/ ___|  _ \| ____|_   _|
\___ \|  _|| |   | |_) |  _|   | |
 ___) | |__| |___|  _ <| |___  | |
|____/|_____\____|_| \_\_____| |_|`;

const BOOT: [string, string][] = [
  ['konami sequence accepted', '↑↑↓↓←→←→BA'],
  ['unlocking the cabin cellar', 'OK'],
  ['dusting off the cipher wheel', 'OK'],
  ['lighting a candle', 'OK'],
];

type Row = {
  id: number;
  kind: RowKind;
  text: string;
  node?: ReactNode;
};

/** Cracks running out from where the terminal hit the floor, in the terminal's own pixels. */
function makeCracks(w: number, h: number) {
  const paths: string[] = [];
  const grow = (x: number, y: number, angle: number, len: number, depth: number) => {
    let d = `M${x.toFixed(1)},${y.toFixed(1)}`;
    let left = len;
    while (left > 0) {
      const step = 10 + Math.random() * 22;
      angle += (Math.random() - 0.5) * 0.7;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      d += `L${x.toFixed(1)},${y.toFixed(1)}`;
      left -= step;
      if (depth < 2 && Math.random() < 0.22) grow(x, y, angle + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6), left * 0.6, depth + 1);
    }
    paths.push(d);
  };
  const hits: [number, number][] = [
    [w * 0.06, h - 4],
    [w * (0.45 + Math.random() * 0.2), h - 3],
  ];
  hits.forEach(([x, y], k) => {
    const n = k ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI * (0.06 + (0.88 * (i + Math.random() * 0.8)) / n);
      grow(x, y, angle, (k ? 0.3 : 0.55) * Math.min(w, h * 1.6) * (0.4 + Math.random() * 0.8), 0);
    }
    // The splintered ring right at the impact.
    const ring = Array.from({ length: 7 }, (_, i) => {
      const a = -Math.PI * (i / 6);
      const r = (k ? 14 : 22) * (0.7 + Math.random() * 0.6);
      return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
    });
    paths.push(`M${ring.join('L')}`);
  });
  return paths;
}

export function SecretRoom({ onClose, still, onEvent }: { onClose: () => void; still: boolean; onEvent(event: string): void }) {
  const room = useRef<HTMLDivElement>(null);
  const term = useRef<HTMLElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [glitch, setGlitch] = useState(false);
  const [value, setValue] = useState('');
  const [cwd, setCwd] = useState<string[]>([]);
  const [full, setFull] = useState<{ render: (close: () => void) => ReactNode } | null>(null);
  const [crash, setCrash] = useState<{ w: number; h: number; cracks: string[] } | null>(null);
  const next = useRef(0);
  // Read by the boot sequence, which must not restart when the callback changes.
  const onEventRef = useRef(onEvent);
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);
  const history = useRef<string[]>([]);
  const cursor = useRef(-1);

  const push = useCallback((kind: RowKind, text: string, node?: ReactNode) => {
    const id = next.current++;
    setRows((r) => [...r, { id, kind, text, node }]);
    return id;
  }, []);
  const patch = useCallback(
    (id: number, text: string) => setRows((r) => r.map((x) => (x.id === id ? { ...x, text } : x))),
    [],
  );

  useEffect(() => {
    if (!bg.current) return;
    try {
      return mountGradientASCII(bg.current, {
        colors: ['#0b0a24', '#2c1f6e', '#7a5cff', '#c7b8ff', '#fff4d6'],
        shape: 'eclipse',
        characters: ' .:-=+*#%@01',
        cellSize: 16,
        glow: 0.5,
        flicker: 0.45,
        clickEffect: 'burst',
        fontFamily: 'ui-monospace, monospace',
      });
    } catch {
      return; // no WebGL2: the terminal still works over the plain backdrop
    }
  }, []);

  useEffect(() => {
    let dead = false;
    const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, still ? 0 : ms));
    (async () => {
      for (const [task, result] of BOOT) {
        const id = push('line', '> ');
        const full = `> ${task} ${'.'.repeat(Math.max(2, 32 - task.length))}`;
        if (still) patch(id, full);
        else
          for (let i = 3; i <= full.length; i += 2) {
            if (dead) return;
            patch(id, full.slice(0, i));
            await wait(11);
          }
        patch(id, `${full} [ ${result} ]`);
        await wait(110);
      }
      const bar = push('bar', '');
      for (let i = 0; i <= 24; i++) {
        if (dead) return;
        patch(bar, `[${'█'.repeat(i)}${'░'.repeat(24 - i)}] ${Math.round((i / 24) * 100)}%`);
        await wait(26);
      }
      await wait(180);
      setGlitch(true);
      await wait(380);
      setGlitch(false);
      if (dead) return;
      push('banner', BANNER);
      push('dim', '// the cabin keeps a few secrets. type a code and press enter.');
      push('dim', '// commands: help · ls · cd · cat · clear · exit');
      setReady(true);
      // Only a boot that ran to its end counts: closing the room mid-boot gives nothing.
      onEventRef.current('terminal');
    })();
    return () => {
      dead = true;
    };
  }, [push, patch, still]);

  useEffect(() => {
    // Not while the map is up: on a phone the keyboard would cover it.
    if (ready && !crash && !full) input.current?.focus({ preventScroll: true });
  }, [ready, busy, crash, full]);
  const closeFull = useCallback(() => setFull(null), []);

  // Once crashed, the terminal lies on the floor of the page, wherever that floor goes.
  useLayoutEffect(() => {
    if (!crash) return;
    const place = () => {
      const r = room.current;
      const el = term.current;
      if (!r || !el) return;
      const pad = parseFloat(getComputedStyle(r).paddingBottom) || 0;
      el.style.setProperty('--drop', `${Math.max(0, r.clientHeight - el.offsetTop - el.offsetHeight + pad - 2)}px`);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [crash]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [rows]);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    if (still) onClose();
  }, [closing, still, onClose]);

  // Escape closes; Tab stays inside the room.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Already handled above it, such as a piece's pop-up.
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [close]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const code = value.trim();
    if (!code || busy) return;
    setValue('');
    history.current.unshift(code);
    cursor.current = -1;
    push('line', `$ ${code}`);
    const cmd = code.toLowerCase();
    if (cmd === 'exit' || cmd === 'quit' || cmd === 'logout') return close();
    if (cmd === 'clear' || cmd === 'cls') return setRows([]);
    if (cmd === 'help' || cmd === 'man') return void HELP.forEach((l) => push('dim', l));
    setBusy(true);
    const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, still ? 0 : ms));
    let crashed = false;
    const shell: Term = {
      push,
      patch,
      wait,
      cwd,
      cd: setCwd,
      still,
      event: onEvent,
      fullscreen: (render) => setFull({ render }),
      crash: () => {
        crashed = true;
        const el = term.current;
        input.current?.blur();
        setCrash({ w: el?.offsetWidth ?? 780, h: el?.offsetHeight ?? 560, cracks: makeCracks(el?.offsetWidth ?? 780, el?.offsetHeight ?? 560) });
      },
    };
    if (await runShell(code, shell)) return void (crashed || setBusy(false));
    const id = push('dim', 'decrypting');
    for (let i = 0; i < 6; i++) {
      patch(id, `decrypting ${'.'.repeat((i % 3) + 1)}`);
      await wait(130);
    }
    try {
      const res = await fetch(`${API}/secret/code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, name: savedCollectorName() ?? undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        unlocks?: string;
      };
      if (res.ok && data.ok && data.unlocks) rememberUnlock(data.unlocks);
      if (res.ok && data.ok) patch(id, `[ ACCESS GRANTED ] ${data.message ?? ''}`.trim());
      else if (res.status === 429) patch(id, '[ SLOW DOWN ] too many attempts, try again in a minute');
      else patch(id, '[ DENIED ] unknown code');
      setRows((r) => r.map((x) => (x.id === id ? { ...x, kind: res.ok && data.ok ? 'ok' : 'err' } : x)));
    } catch {
      setRows((r) =>
        r.map((x) =>
          x.id === id
            ? {
                ...x,
                kind: 'err',
                text: '[ OFFLINE ] the cabin is out of reach',
              }
            : x,
        ),
      );
    }
    setBusy(false);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const done = complete(value, cwd);
      setValue(done.value);
      if (done.choices) push('dim', done.choices.join('   '));
      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const h = history.current;
    cursor.current = Math.max(-1, Math.min(h.length - 1, cursor.current + (e.key === 'ArrowUp' ? 1 : -1)));
    setValue(cursor.current < 0 ? '' : h[cursor.current]);
  };

  return (
    <div
      ref={room}
      className={`bv-secret${glitch ? ' is-glitching' : ''}${closing ? ' is-closing' : ''}${still ? ' is-still' : ''}${crash ? ' is-crashed' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="The secret room"
      onAnimationEnd={(e) => e.animationName === 'bv-secret-fade' && onClose()}
    >
      <div className="bv-secret__bg" ref={bg} aria-hidden="true" />
      <div className="bv-secret__scan" aria-hidden="true" />
      <section className="bv-secret__term" ref={term} onClick={() => crash || input.current?.focus({ preventScroll: true })}>
        <header className="bv-secret__title">
          <i />
          <i />
          <i />
          <span>{crash ? 'terminal (not responding)' : `guest@brighter-cabin: ${cwdLabel(cwd)}`}</span>
          <button type="button" onClick={close} aria-label="Leave the secret room">
            esc
          </button>
        </header>
        <div className="bv-secret__log" ref={log} role="log" aria-live="polite">
          {rows.map((r) => (
            <div key={r.id} className={`bv-secret__row bv-secret__row--${r.kind}`}>
              {r.node ?? r.text}
            </div>
          ))}
        </div>
        <form className="bv-secret__prompt" onSubmit={submit} hidden={!ready || !!crash}>
          <label htmlFor="bv-secret-input">guest@brighter-cabin:{cwdLabel(cwd)}$</label>
          <input
            id="bv-secret-input"
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onInputKey}
            disabled={busy}
            maxLength={96}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-label="Secret code or command"
          />
        </form>
        {crash && (
          <svg className="bv-secret__cracks" viewBox={`0 0 ${crash.w} ${crash.h}`} preserveAspectRatio="none" aria-hidden="true">
            {crash.cracks.map((d, i) => (
              <path key={i} d={d} pathLength={1} style={{ animationDelay: `${0.62 + (i % 9) * 0.025}s` }} />
            ))}
          </svg>
        )}
      </section>
      {full && full.render(closeFull)}
    </div>
  );
}
