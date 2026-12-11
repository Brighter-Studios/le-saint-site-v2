import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { rememberEvent } from '../advent/collection';
import ModelView, { loadModel } from '../advent2d/ModelView';
import { writeTokenHuntStatus } from './bridge';
import { CHEST_IMAGE, fmt, openChest, TOKEN_EVENT, TOKEN_MODEL, TOKEN_ONE_IN } from './odds';
import { playTokenFx } from './tokenFx';
import './chest.css';

/**
 * Day 5: the Pirate Chest. On purpose, nothing here: a dull chest, a counter, and one chance in 137,500 per chest
 * of the Pirate Token. No other loot, no boosts.
 */

const SAVE_KEY = 'th-chest-save';

interface Save {
  opened: number;
  tokens: number;
}

function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Partial<Save> | null;
    if (s && typeof s.opened === 'number') return { opened: s.opened, tokens: typeof s.tokens === 'number' ? s.tokens : 0 };
  } catch {
    /* private mode or bad save */
  }
  return { opened: 0, tokens: 0 };
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function ChestClicker() {
  const [save, setSave] = useState(load);
  /** null, or the reveal: charging until the burst, then the token. */
  const [reveal, setReveal] = useState<null | 'charge' | 'token'>(null);
  const [thud, setThud] = useState(0);
  /** The chest count at which the last token fell. */
  const [at, setAt] = useState(0);
  const chest = useRef<HTMLSpanElement>(null);
  const fxCanvas = useRef<HTMLCanvasElement>(null);
  const skyCanvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<ReturnType<typeof playTokenFx> | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const charging = reveal === 'charge';
  const shown = reveal !== null;

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      /* private mode */
    }
    writeTokenHuntStatus(save.tokens);
  }, [save]);

  // The token's model loads ahead, so it is ready the moment the chest bursts.
  useEffect(() => {
    loadModel(TOKEN_MODEL).catch(() => {});
  }, []);

  // The light show runs from the first charge until the reveal is closed.
  useEffect(() => {
    if (!shown) return;
    const run = playTokenFx({ canvas: fxCanvas.current!, sky: skyCanvas.current!, chest: chest.current!, onPop: () => setReveal('token') });
    fx.current = run;
    if (reducedMotion()) run.skip();
    return () => {
      run.stop();
      fx.current = null;
    };
  }, [shown]);

  useEffect(() => {
    if (reveal !== 'token') return;
    const t = setTimeout(() => close.current?.focus({ preventScroll: true }), 1600);
    return () => clearTimeout(t);
  }, [reveal]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (charging && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        fx.current?.skip();
      } else if (!charging && e.key === 'Escape') setReveal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown, charging]);

  const open = () => {
    if (shown) return;
    const token = openChest();
    const opened = save.opened + 1;
    setSave((s) => ({ opened: s.opened + 1, tokens: s.tokens + (token ? 1 : 0) }));
    if (token) {
      setAt(opened);
      setReveal('charge');
      rememberEvent(TOKEN_EVENT);
    } else setThud((n) => n + 1);
  };

  return (
    <main className={`tk${shown ? ' is-revealing' : ''}`}>
      <Link className="tk-back" to="/advent/" aria-label="Back to the calendar">
        ←
      </Link>

      {shown && <canvas ref={skyCanvas} className="tk-sky" aria-hidden="true" />}

      <button type="button" className="tk-chest" onClick={open} aria-label="Open a chest" disabled={shown}>
        <span ref={chest} className={`tk-chest-body${reveal === 'token' ? ' is-gone' : ''}`}>
          <img key={thud} className={thud ? 'is-thud' : undefined} src={CHEST_IMAGE} alt="" draggable={false} />
        </span>
      </button>

      <p className="tk-count">
        <span className="tk-count-n">{fmt(save.opened)}</span>
        <span className="tk-count-l">{save.opened === 1 ? 'chest' : 'chests'}</span>
      </p>

      {shown && <canvas ref={fxCanvas} className="tk-fx" aria-hidden="true" onClick={() => fx.current?.skip()} />}

      {reveal === 'token' && (
        <div className="tk-reveal" role="dialog" aria-modal="true" aria-labelledby="tk-reveal-title">
          <div className="tk-token">
            <ModelView url={TOKEN_MODEL} lit={1} fade={0.6} active intro interactive pad={1.25} still={reducedMotion()} className="tk-model" label="The Pirate Token" />
          </div>
          <div className="tk-reveal-text">
            <p className="tk-reveal-kicker">Pirate Shop Access</p>
            <h2 id="tk-reveal-title" className="tk-reveal-title">
              The Pirate Token
            </h2>
            <p className="tk-reveal-odds">
              1 in {fmt(TOKEN_ONE_IN)} · chest {fmt(at)}
            </p>
            <p className="tk-reveal-note">Added to your Advent collection.</p>
            <button ref={close} type="button" className="tk-reveal-ok" onClick={() => setReveal(null)}>
              Continue
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
