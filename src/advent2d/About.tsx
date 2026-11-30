import './about.css';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import shotCabin from './assets/about/cabin.webp';
import shotCalendar from './assets/about/calendar.webp';
import shotSecret from './assets/about/secret.webp';

const KEY = 'bb-advent-2026-about-seen';
const FIRST_DELAY_MS = 1800;

/** The first block is the calendar itself and leads the dialog; the others sit side by side under it. */
interface Block {
  title: string;
  text: string;
  rewards?: { label: string; note: string; href?: string }[];
  src: string;
  alt: string;
}

const BLOCKS: Block[] = [
  {
    title: 'Calendar',
    text: 'From December 1 to 24, a new door opens every day:',
    rewards: [
      { label: 'Projects Releases', note: "All of Brighter's independent projects released before 2027." },
      { label: 'Claude Subscriptions', note: 'One week each, with several to win.' },
      { label: 'Dev logs', note: 'For Monochrome.' },
      { label: 'Suiveurtag Challenges', note: 'TikTok: @suiveurtag', href: 'https://www.tiktok.com/@suiveurtag' },
    ],
    src: shotCalendar,
    alt: 'The door for December 1, counting down to its opening.',
  },
  {
    title: 'Updates',
    text: 'I update the calendar all month. New places, like the Cabin, open up as the days go by. Come back often.',
    src: shotCabin,
    alt: 'A log fire burning in a brick fireplace.',
  },
  {
    title: 'Secrets',
    text: 'Not everything is behind a door. Some things are hidden in the calendar itself, for those who look closely.',
    src: shotSecret,
    alt: 'A black disc ringed by a green glow made of code.',
  },
];

/**
 * Opens by itself on a visitor's first visit, unless they are on a gift (arrived on one, or opened one before the delay ran out).
 * `shown` stays true through the exit animation, so the page behind does not react until the dialog is gone.
 */
export function useAbout(onGift: boolean) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const gift = useRef(onGift);
  useEffect(() => {
    gift.current = onGift;
  });

  useEffect(() => {
    if (gift.current) return;
    let seen: string | null;
    try {
      seen = localStorage.getItem(KEY);
    } catch {
      seen = '1';
    }
    if (seen) return;
    const t = setTimeout(() => {
      if (gift.current) return;
      setOpen(true);
      setShown(true);
    }, FIRST_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  const show = useCallback(() => {
    setOpen(true);
    setShown(true);
  }, []);
  const exited = useCallback(() => setShown(false), []);
  const hide = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* private mode: it will show again next visit */
    }
  }, []);
  return { open, shown, show, hide, exited };
}

export function AboutButton({ onOpen }: { onOpen(): void }) {
  return (
    <button type="button" className="bv-about-btn" onClick={onOpen} aria-haspopup="dialog">
      <span className="bv-about-btn__mark" aria-hidden="true">
        ?
      </span>
      <span className="bv-about-btn__label">What is this?</span>
    </button>
  );
}

function Rewards({ items }: { items: NonNullable<Block['rewards']> }) {
  return (
    <ul className="bv-about__rewards">
      {items.map((reward, i) => {
        const tooltipId = `bv-about-reward-${i}`;
        return (
          <li key={reward.label}>
            <span className="bv-about__reward">
              <button type="button" className="bv-about__term" aria-describedby={tooltipId}>
                {reward.label}
              </button>
              <span className="bv-about__tooltip" id={tooltipId} role="tooltip">
                {reward.note}{' '}
                {reward.href && (
                  <a href={reward.href} target="_blank" rel="noreferrer">
                    Open TikTok
                  </a>
                )}
              </span>
            </span>
          </li>
        );
      })}
      <li>And more to come</li>
    </ul>
  );
}

function Section({ block, lead }: { block: Block; lead?: boolean }) {
  return (
    <section className={lead ? 'bv-about__lead' : 'bv-about__aside'}>
      <img className="bv-about__shot" src={block.src} alt={block.alt} draggable={false} />
      <div className="bv-about__text">
        <h3>{block.title}</h3>
        <p>{block.text}</p>
        {block.rewards && <Rewards items={block.rewards} />}
      </div>
    </section>
  );
}

export function About({ onClose }: { onClose(): void }) {
  const reduce = !!useReducedMotion();
  const dialog = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [calendar, ...asides] = BLOCKS;

  // Focus, Escape and focus trap, like the gift panel.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    primary.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!items.length) return;
      const first = items[0];
      const end = items[items.length - 1];
      // Focus fell out of the dialog (a click on plain text): bring it back instead of tabbing into the page behind.
      if (!dialog.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
        return;
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        end.focus();
      } else if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="bv-about-layer" role="presentation">
      <motion.div
        className="bv-about-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.3 } }}
        transition={{ duration: 0.45 }}
        onClick={onClose}
      />
      <motion.div
        ref={dialog}
        className="bv-about"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bv-about-title"
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 24, filter: 'blur(8px)' }}
        animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', transition: reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 200, damping: 24 } }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16, filter: 'blur(6px)', transition: { duration: 0.24, ease: 'easeIn' } }}
      >
        <header className="bv-about__head">
          <h2 id="bv-about-title" className="bv-about__heading">
            What is this?
          </h2>
          <button type="button" className="bv-about__close" onClick={onClose}>
            <span className="sr-only">Close</span>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="bv-about__body">
          <Section block={calendar} lead />
          <div className="bv-about__asides">
            {asides.map((b) => (
              <Section key={b.title} block={b} />
            ))}
          </div>
        </div>

        <footer className="bv-about__foot">
          <button ref={primary} type="button" className="bv-about__next" onClick={onClose}>
            Start exploring
          </button>
        </footer>
      </motion.div>
    </div>
  );
}
