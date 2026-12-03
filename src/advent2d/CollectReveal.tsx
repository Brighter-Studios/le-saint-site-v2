import { motion } from 'motion/react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { CollectionItem } from '../advent/collection';
import { ModelView } from './LazyModel';
import { Sparkle } from './Sparkle';

/** Sparks thrown out by the burst: angle (deg), distance (vmin), size, delay (s). */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  a: (i / 14) * 360 + (i % 2 ? 9 : -6),
  d: 26 + ((i * 37) % 17),
  s: 14 + ((i * 11) % 16),
  t: 0.5 + (i % 4) * 0.06,
}));

interface Props {
  item: CollectionItem;
  still: boolean;
  /** No name saved yet: the progress only lives on this device. */
  unsaved: boolean;
  onSee(): void;
  onClose(): void;
}

/**
 * A new piece for the collection: the screen dims, light bursts, the piece spins in as a black silhouette
 * and catches the light, then its name comes up.
 */
export function CollectReveal({ item, still, unsaved, onSee, onClose }: Props) {
  const primary = useRef<HTMLButtonElement>(null);
  const [lit, setLit] = useState(still ? 1 : 0);

  useEffect(() => {
    if (still) return;
    const t = setTimeout(() => setLit(1), 1300);
    return () => clearTimeout(t);
  }, [still]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => primary.current?.focus({ preventScroll: true }), still ? 0 : 1800);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Closes this piece only: an open terminal underneath must not hear the same key.
      e.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      previous?.focus({ preventScroll: true });
    };
  }, [onClose, still]);

  const late = (s: number) => (still ? 0 : s);

  return (
    <motion.div
      className={`bv-reveal${still ? ' is-still' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bv-reveal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: still ? 0.2 : 0.5 } }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
    >
      <div className="bv-reveal__backdrop" onClick={onClose} aria-hidden="true" />
      <div className="bv-reveal__fx" aria-hidden="true">
        <span className="bv-reveal__rays" />
        <span className="bv-reveal__flash" />
        <span className="bv-reveal__ring" />
        <span className="bv-reveal__ring bv-reveal__ring--late" />
        {!still &&
          SPARKS.map((p, i) => (
            <span
              key={i}
              className="bv-reveal__spark"
              style={{ '--a': `${p.a}deg`, '--d': `${p.d}vmin`, animationDelay: `${p.t}s` } as CSSProperties}
            >
              <Sparkle size={p.s} halo={false} />
            </span>
          ))}
      </div>

      <div className="bv-reveal__body">
        <motion.p
          className="bv-reveal__eyebrow"
          initial={still ? false : { opacity: 0, y: 12, letterSpacing: '0.6em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '0.32em', transition: { delay: late(0.35), duration: 0.9, ease: [0.23, 1, 0.32, 1] } }}
        >
          New piece unlocked
        </motion.p>

        <div className="bv-reveal__stage">
          <span className="bv-reveal__halo" />
          <ModelView url={item.model} lit={lit} fade={1.1} active intro still={still} interactive pad={1.4} className="bv-reveal__model" label={item.title} />
        </div>

        <motion.h2
          id="bv-reveal-title"
          className="bv-reveal__title"
          initial={still ? false : { opacity: 0, y: 18, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { delay: late(1.9), duration: 0.8, ease: [0.23, 1, 0.32, 1] } }}
        >
          {item.title}
        </motion.h2>
        <motion.p
          className="bv-reveal__desc"
          initial={still ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { delay: late(2.15), duration: 0.8, ease: [0.23, 1, 0.32, 1] } }}
        >
          {item.description}
          {unsaved && <span className="bv-reveal__note">Pick a name in the collection to keep it on every device.</span>}
        </motion.p>
        <motion.div
          className="bv-reveal__actions"
          initial={still ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { delay: late(2.4), duration: 0.7, ease: [0.23, 1, 0.32, 1] } }}
        >
          <button ref={primary} type="button" className="bv-reveal__see" onClick={onSee}>
            See my collection
          </button>
          <button type="button" className="bv-reveal__close" onClick={onClose}>
            Later
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
