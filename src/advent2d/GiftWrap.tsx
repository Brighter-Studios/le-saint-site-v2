import './ready.css';

/** The ribbon and bow that mark a door as ready to open. */
export function GiftWrap() {
  return (
    <span className="bv-wrap" aria-hidden="true">
      <span className="bv-wrap__band" />
      <svg className="bv-wrap__bow" viewBox="0 0 100 64">
        <defs>
          <linearGradient id="bv-satin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#ffe3f3" />
            <stop offset="1" stopColor="#e7a6d6" />
          </linearGradient>
        </defs>
        <g fill="url(#bv-satin)" stroke="#fff" strokeWidth="0.8" strokeLinejoin="round">
          {/* Tails, then loops, then the knot on top. */}
          <path d="M45 34C40 44 33 52 24 57L33 56L35 63C43 55 49 46 52 36Z" />
          <path d="M55 34C60 44 67 52 76 57L67 56L65 63C57 55 51 46 48 36Z" />
          <path d="M48 31C36 10 14 3 8 14C2 27 22 40 48 35Z" />
          <path d="M52 31C64 10 86 3 92 14C98 27 78 40 52 35Z" />
        </g>
        <path d="M43 30C32 18 20 14 17 19C15 25 28 31 43 32ZM57 30C68 18 80 14 83 19C85 25 72 31 57 32Z" fill="#a8559f" opacity="0.55" />
        <rect x="41" y="25" width="18" height="16" rx="6" fill="url(#bv-satin)" stroke="#fff" strokeWidth="0.8" />
      </svg>
    </span>
  );
}
