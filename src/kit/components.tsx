import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type {
  CalloutProps,
  CodeProps,
  DevlogProps,
  GalleryProps,
  GiftRevealProps,
  ImageProps,
  KitComponents,
  LinkCardProps,
  ProseProps,
  StatProps,
  TikTokProps,
  VideoProps,
} from './api';
import './kit.css';

function Prose({ children }: ProseProps) {
  return <div className="kit-prose">{children}</div>;
}

function Devlog({ project, version, date, children }: DevlogProps) {
  return (
    <article className="kit-devlog">
      <header className="kit-devlog__head">
        <span className="kit-devlog__project">{project}</span>
        {version && <span className="kit-devlog__version">{version}</span>}
        {date && <time className="kit-devlog__date">{date}</time>}
      </header>
      <div className="kit-prose">{children}</div>
    </article>
  );
}

/** Click-to-load player: nothing third-party loads until the visitor asks for it. */
function Facade({ ratio, title, poster, onPlay }: { ratio: string; title: string; poster?: string; onPlay(): void }) {
  return (
    <button type="button" className="kit-facade" style={{ aspectRatio: ratio }} onClick={onPlay}>
      {poster && <img src={poster} alt="" loading="lazy" />}
      <span className="kit-facade__play" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
        </svg>
      </span>
      <span className="kit-facade__title">Lire « {title} »</span>
    </button>
  );
}

function Video({ youtube, src, poster, title }: VideoProps) {
  const [playing, setPlaying] = useState(false);
  if (src) {
    return (
      <figure className="kit-media">
        <video src={src} poster={poster} controls preload="metadata" title={title} />
      </figure>
    );
  }
  const thumb = poster ?? (youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : undefined);
  return (
    <figure className="kit-media">
      {playing && youtube ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtube)}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          style={{ aspectRatio: '16 / 9' }}
        />
      ) : (
        <Facade ratio="16 / 9" title={title} poster={thumb} onPlay={() => setPlaying(true)} />
      )}
    </figure>
  );
}

function TikTok({ id, title }: TikTokProps) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="kit-media kit-media--tall">
      {playing ? (
        <iframe
          src={`https://www.tiktok.com/player/v1/${encodeURIComponent(id)}?autoplay=1&rel=0&description=1`}
          title={title}
          allow="autoplay; encrypted-media; fullscreen"
          style={{ aspectRatio: '9 / 16' }}
        />
      ) : (
        <Facade ratio="9 / 16" title={title} onPlay={() => setPlaying(true)} />
      )}
    </figure>
  );
}

function Image({ src, alt, caption }: ImageProps) {
  return (
    <figure className="kit-image">
      <img src={src} alt={alt} loading="lazy" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function Gallery({ images }: GalleryProps) {
  return (
    <div className="kit-gallery" role="list">
      {images.map((img) => (
        <div role="listitem" key={img.src}>
          <Image {...img} />
        </div>
      ))}
    </div>
  );
}

function LinkCard({ href, title, description }: LinkCardProps) {
  const host = (() => {
    try {
      return new URL(href).host.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();
  return (
    <a className="kit-link" href={href} target="_blank" rel="noopener noreferrer">
      <span className="kit-link__title">{title}</span>
      {description && <span className="kit-link__desc">{description}</span>}
      {host && <span className="kit-link__host">{host}</span>}
    </a>
  );
}

function Callout({ tone = 'fire', title, children }: CalloutProps) {
  return (
    <aside className={`kit-callout kit-callout--${tone}`}>
      {title && <p className="kit-callout__title">{title}</p>}
      <div className="kit-prose">{children}</div>
    </aside>
  );
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard refused: the text stays selectable */
    }
  };
  return { copied, copy };
}

function Code({ children, lang }: CodeProps) {
  const { copied, copy } = useCopy();
  return (
    <div className="kit-code">
      <div className="kit-code__bar">
        <span>{lang ?? 'code'}</span>
        <button type="button" onClick={() => copy(children)}>
          {copied ? 'Copié' : 'Copier'}
        </button>
      </div>
      <pre>
        <code>{children}</code>
      </pre>
    </div>
  );
}

function GiftReveal({ label, secret, hint }: GiftRevealProps) {
  const [shown, setShown] = useState(false);
  const { copied, copy } = useCopy();
  return (
    <div className="kit-gift">
      <p className="kit-gift__label">{label}</p>
      <AnimatePresence mode="wait" initial={false}>
        {shown ? (
          <motion.div
            key="secret"
            className="kit-gift__secret"
            initial={{ opacity: 0, y: 8, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}
          >
            <code>{secret}</code>
            <button type="button" onClick={() => copy(secret)}>
              {copied ? 'Copié' : 'Copier'}
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="reveal"
            type="button"
            className="kit-gift__reveal"
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setShown(true)}
          >
            Révéler le code
          </motion.button>
        )}
      </AnimatePresence>
      {hint && <div className="kit-gift__hint">{hint}</div>}
    </div>
  );
}

function Stat({ value, label }: StatProps) {
  return (
    <div className="kit-stat">
      <span className="kit-stat__value">{value}</span>
      <span className="kit-stat__label">{label}</span>
    </div>
  );
}

export const components = {
  Prose,
  Devlog,
  Video,
  TikTok,
  Image,
  Gallery,
  LinkCard,
  Callout,
  Code,
  GiftReveal,
  Stat,
} satisfies KitComponents;
