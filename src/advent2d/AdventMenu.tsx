import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import StaggeredMenu, { type StaggeredMenuItem } from '../components/bits/StaggeredMenu';
import { readTokenHuntStatus } from '../tokenhunt/bridge';
import { Sparkle } from './Sparkle';

/**
 * Where "Main site" leads. Advent is a section people step into and back out of: this is the way out.
 * Point it at the main site's home once the advent section no longer sits at the root.
 */
export const MAIN_SITE_URL = '/';

type Section = 'collection' | 'calendar' | 'chalet';

interface Props {
  section: Section;
  /** The collection is open (from day 2). */
  collection: boolean;
  /** Pieces found so far, out of all of them. */
  owned: number;
  total: number;
  /** Gifts unlocked but not opened yet. */
  toOpen: number;
  /** Gifts not opened yet, out of all of them. */
  left: number;
  reduce: boolean;
  /** Animations are switched off: the mark shows its finished state. */
  still: boolean;
  onOpenChange(open: boolean): void;
}

/**
 * The section's mark: Brighter over "Advent", ringed, with its star. A shooting star brings the star in, quietly.
 * Remounting it replays the entrance.
 */
function AdventMark({ still }: { still: boolean }) {
  return (
    <div className={`bv-menu__mark${still ? ' is-still' : ''}`} role="img" aria-label="Brighter Advent 2026">
      <span className="bv-menu__brand">
        Brighter Builds<sup>®</sup>
      </span>
      <span className="bv-menu__stage" aria-hidden="true">
        <svg className="bv-menu__orbit" viewBox="0 0 640 240">
          <defs>
            <linearGradient id="bv-menu-orbit" gradientUnits="userSpaceOnUse" x1="30" x2="610" y1="0" y2="0">
              <stop offset="0" stopColor="#d7b4ff" />
              <stop offset="0.5" stopColor="#a985ff" stopOpacity="0.35" />
              <stop offset="1" stopColor="#ffe6f7" />
            </linearGradient>
          </defs>
          <ellipse cx="320" cy="128" rx="290" ry="70" transform="rotate(-9 320 128)" stroke="url(#bv-menu-orbit)" pathLength={1} />
        </svg>
        <span className="bv-menu__word">
          {[...'Advent'].map((ch, i) => (
            <span key={i} className="bv-menu__letter" style={{ '--i': i } as CSSProperties}>
              {ch}
            </span>
          ))}
        </span>
        {/* The same box as the orbit, so the star stays on the ring. */}
        <span className="bv-menu__starbox">
          <span className="bv-menu__star">
            <i className="bv-menu__meteor" />
            <Sparkle size={34} pinch={0.085} />
          </span>
        </span>
      </span>
      <span className="bv-menu__year">2026</span>
    </div>
  );
}

/** The advent section's menu: the section's mark on top, its rooms, and the way out at the bottom. */
export function AdventMenu({ section, collection, owned, total, toOpen, left, reduce, still, onOpenChange }: Props) {
  const navigate = useNavigate();
  const [openings, setOpenings] = useState(0);
  // Unmounted while open (a gift panel took over): the page must not stay locked as if the menu were still up.
  useEffect(() => () => onOpenChange(false), [onOpenChange]);

  const items = useMemo<StaggeredMenuItem[]>(
    () => [
      ...(collection ? [{ label: 'Collection', hint: `${owned}/${total}`, link: '/advent/collection', current: section === 'collection' }] : []),
      { label: 'Calendar', hint: toOpen > 0 ? `${toOpen} to open` : left > 0 ? `${left} left` : undefined, link: '/advent/', current: section === 'calendar' },
      { label: 'The Cabin', hint: 'Opening soon', link: '/advent/chalet', current: section === 'chalet' },
      // Day 5's chest: the menu only shows whether its Pirate Token was found.
      { label: 'Pirate Shop Token', hint: readTokenHuntStatus()?.found ? 'Token found' : 'Day 5', link: '/token-hunt' },
    ],
    [section, collection, owned, total, toOpen, left],
  );

  return (
    <StaggeredMenu
      className="bv-menu"
      position="left"
      isFixed
      items={items}
      displaySocials={false}
      displayItemNumbering
      colors={['#b48cff', '#ff9fd8']}
      accentColor="#ff9fd8"
      menuButtonColor="#f7efff"
      openMenuButtonColor="#f7efff"
      reducedMotion={reduce}
      onMenuOpen={() => {
        setOpenings((n) => n + 1);
        onOpenChange(true);
      }}
      onMenuClose={() => onOpenChange(false)}
      onItemClick={(item, e) => {
        e.preventDefault();
        navigate(item.link);
      }}
      panelHeader={<AdventMark key={openings} still={still} />}
      footer={
        // Leaves the section with a full page load, unlike the rooms above.
        <a className="bv-menu__exit" href={MAIN_SITE_URL} aria-label="Leave Advent and go back to the Brighter main site">
          <span className="bv-menu__exitBadge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="bv-menu__exitText">
            <small>Leave Advent</small>
            <span>Back to main site</span>
          </span>
          <Sparkle className="bv-menu__exitStar" size={22} pinch={0.09} halo={false} />
        </a>
      }
    />
  );
}
