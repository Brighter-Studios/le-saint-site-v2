import { Link } from 'react-router';
import './advent-button.css';

const FLAKES = 14;
const LIGHTS = 9;

function tagLabel(now = new Date()) {
  if (now.getMonth() === 11 && now.getDate() <= 24) return `Day ${now.getDate()}`;
  if (now.getMonth() === 11) return 'All open';
  return 'Dec 1';
}

export default function AdventButton() {
  return (
    <Link to="/advent/" className="advent-cta" aria-label="Advent 2026, open the calendar">
      <span className="advent-cta__halo" aria-hidden="true" />
      <span className="advent-cta__body" aria-hidden="true">
        <span className="advent-cta__snow">
          {Array.from({ length: FLAKES }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
        </span>
        <svg className="advent-cta__bauble" viewBox="0 0 24 34">
          <line x1="12" y1="0" x2="12" y2="10" />
          <rect x="9" y="8" width="6" height="4" rx="1" />
          <circle cx="12" cy="22" r="10" />
          <path d="M5 20c4 3 10 3 14 0" />
          <circle cx="8.5" cy="18" r="2" className="shine" />
        </svg>
        <span className="advent-cta__text">
          <span className="advent-cta__title">Advent 2026</span>
          <span className="advent-cta__sub">24 days of gifts</span>
        </span>
        <span className="advent-cta__arrow">↗</span>
      </span>
      <svg className="advent-cta__cap" viewBox="0 0 200 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6 12C6 5 12 2 22 3c10-3 22 1 32-1 12-2 20 2 32 0 12-2 22 2 34 0 12-2 22 1 34 0 10-1 20-1 26 3 6 3 4 9 3 12-1 3-3 4-5 3-2-1-2-4-5-4s-4 6-8 6-4-5-8-5-6 3-12 3-8-3-14-2-8 7-12 7-4-6-9-6-10 4-17 3-8-4-13-3-6 5-11 5-5-4-9-4-6 2-11 1C9 18 6 16 6 12z" />
      </svg>
      <span className="advent-cta__lights" aria-hidden="true">
        {Array.from({ length: LIGHTS }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}
      </span>
      <span className="advent-cta__tag" aria-hidden="true">{tagLabel()}</span>
    </Link>
  );
}
