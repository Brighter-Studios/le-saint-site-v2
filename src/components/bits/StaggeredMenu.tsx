import { gsap } from 'gsap';
import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import './StaggeredMenu.css';

export interface StaggeredMenuItem {
  label: string;
  ariaLabel?: string;
  link: string;
  /** Small caption under the label. */
  hint?: string;
  current?: boolean;
  /** Leaves the app: `onItemClick` should let the browser follow the link. */
  external?: boolean;
}

export interface StaggeredMenuSocialItem {
  label: string;
  link: string;
}

export interface StaggeredMenuProps {
  position?: 'left' | 'right';
  colors?: string[];
  items?: StaggeredMenuItem[];
  socialItems?: StaggeredMenuSocialItem[];
  displaySocials?: boolean;
  socialsTitle?: string;
  displayItemNumbering?: boolean;
  className?: string;
  logo?: ReactNode;
  /** Shown at the top of the open panel, above the items. */
  panelHeader?: ReactNode;
  footer?: ReactNode;
  menuButtonColor?: string;
  openMenuButtonColor?: string;
  accentColor?: string;
  changeMenuColorOnOpen?: boolean;
  isFixed?: boolean;
  closeOnClickAway?: boolean;
  reducedMotion?: boolean;
  labels?: { open: string; close: string };
  onMenuOpen?: () => void;
  onMenuClose?: () => void;
  /** Called on item click; call `e.preventDefault()` to handle navigation yourself. The menu closes either way. */
  onItemClick?: (item: StaggeredMenuItem, e: ReactMouseEvent<HTMLAnchorElement>) => void;
}

// Toggle icon: two strokes, wavy when closed, straight and crossed when open. Matching segment counts let GSAP tween `d`.
const RIBBONS = {
  closed: ['M3 10 C8 1 12 15 19 7', 'M5 17 C10 8 14 22 21 14'],
  open: ['M6 6 C10 10 14 14 18 18', 'M6 18 C10 14 14 10 18 6'],
};

/** React Bits StaggeredMenu, ported to TypeScript (Escape, focus return, reduced motion, client-side links). */
export function StaggeredMenu({
  position = 'right',
  colors = ['#B497CF', '#5227FF'],
  items = [],
  socialItems = [],
  displaySocials = true,
  socialsTitle = 'Socials',
  displayItemNumbering = true,
  className,
  logo,
  panelHeader,
  footer,
  menuButtonColor = '#fff',
  openMenuButtonColor = '#fff',
  accentColor = '#5227FF',
  changeMenuColorOnOpen = true,
  isFixed = false,
  closeOnClickAway = true,
  reducedMotion = false,
  labels = { open: 'Menu', close: 'Close' },
  onMenuOpen,
  onMenuClose,
  onItemClick,
}: StaggeredMenuProps) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const preLayersRef = useRef<HTMLDivElement>(null);
  const preLayerElsRef = useRef<HTMLElement[]>([]);
  const iconRef = useRef<SVGSVGElement>(null);
  const textInnerRef = useRef<HTMLSpanElement>(null);
  const [textLines, setTextLines] = useState([labels.open, labels.close]);

  const openTlRef = useRef<gsap.core.Timeline | null>(null);
  const closeTweenRef = useRef<gsap.core.Tween | null>(null);
  const iconTweenRef = useRef<gsap.core.Tween | null>(null);
  const textCycleAnimRef = useRef<gsap.core.Tween | null>(null);
  const colorTweenRef = useRef<gsap.core.Tween | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);

  const offscreen = position === 'left' ? -100 : 100;
  const panelId = `sm-panel-${position}`;

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const panel = panelRef.current;
      const preContainer = preLayersRef.current;
      const textInner = textInnerRef.current;
      if (!panel || !textInner) return;

      const preLayers = preContainer ? Array.from(preContainer.querySelectorAll<HTMLElement>('.sm-prelayer')) : [];
      preLayerElsRef.current = preLayers;

      gsap.set([panel, ...preLayers], { xPercent: offscreen, opacity: 1 });
      if (preContainer) gsap.set(preContainer, { xPercent: 0, opacity: 1 });
      gsap.set(textInner, { yPercent: 0 });
      if (toggleBtnRef.current) gsap.set(toggleBtnRef.current, { color: menuButtonColor });
    });
    return () => ctx.revert();
  }, [menuButtonColor, offscreen]);

  const resetContent = useCallback((panel: HTMLElement) => {
    const itemEls = panel.querySelectorAll('.sm-panel-itemLabel');
    const numberEls = panel.querySelectorAll('.sm-panel-list[data-numbering] .sm-panel-item');
    const fades = panel.querySelectorAll('.sm-fade');
    if (itemEls.length) gsap.set(itemEls, { yPercent: 140, rotate: 10 });
    if (numberEls.length) gsap.set(numberEls, { '--sm-num-opacity': 0 });
    if (fades.length) gsap.set(fades, { y: 25, opacity: 0 });
  }, []);

  const buildOpenTimeline = useCallback(() => {
    const panel = panelRef.current;
    const layers = preLayerElsRef.current;
    if (!panel) return null;

    openTlRef.current?.kill();
    closeTweenRef.current?.kill();
    closeTweenRef.current = null;

    const itemEls = Array.from(panel.querySelectorAll('.sm-panel-itemLabel'));
    const numberEls = Array.from(panel.querySelectorAll('.sm-panel-list[data-numbering] .sm-panel-item'));
    const fades = Array.from(panel.querySelectorAll('.sm-fade'));
    resetContent(panel);

    const tl = gsap.timeline({ paused: true });
    layers.forEach((el, i) => {
      tl.fromTo(el, { xPercent: offscreen }, { xPercent: 0, duration: 0.5, ease: 'power4.out' }, i * 0.07);
    });
    const lastTime = layers.length ? (layers.length - 1) * 0.07 : 0;
    const panelInsertTime = lastTime + (layers.length ? 0.08 : 0);
    const panelDuration = 0.65;
    tl.fromTo(panel, { xPercent: offscreen }, { xPercent: 0, duration: panelDuration, ease: 'power4.out' }, panelInsertTime);

    if (itemEls.length) {
      const itemsStart = panelInsertTime + panelDuration * 0.15;
      tl.to(itemEls, { yPercent: 0, rotate: 0, duration: 1, ease: 'power4.out', stagger: { each: 0.1, from: 'start' } }, itemsStart);
      if (numberEls.length) {
        tl.to(
          numberEls,
          { duration: 0.6, ease: 'power2.out', '--sm-num-opacity': 1, stagger: { each: 0.08, from: 'start' } },
          itemsStart + 0.1,
        );
      }
    }
    if (fades.length) {
      tl.to(
        fades,
        { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', stagger: { each: 0.08, from: 'start' } },
        panelInsertTime + panelDuration * 0.4,
      );
    }

    openTlRef.current = tl;
    return tl;
  }, [offscreen, resetContent]);

  const playOpen = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    const tl = buildOpenTimeline();
    if (!tl) {
      busyRef.current = false;
      return;
    }
    tl.eventCallback('onComplete', () => {
      busyRef.current = false;
    });
    if (reducedMotion) tl.progress(1);
    else tl.play(0);
  }, [buildOpenTimeline, reducedMotion]);

  const playClose = useCallback(() => {
    openTlRef.current?.kill();
    openTlRef.current = null;
    const panel = panelRef.current;
    if (!panel) return;
    closeTweenRef.current?.kill();
    closeTweenRef.current = gsap.to([...preLayerElsRef.current, panel], {
      xPercent: offscreen,
      duration: reducedMotion ? 0 : 0.32,
      ease: 'power3.in',
      overwrite: 'auto',
      onComplete: () => {
        resetContent(panel);
        busyRef.current = false;
      },
    });
  }, [offscreen, reducedMotion, resetContent]);

  const animateIcon = useCallback(
    (opening: boolean) => {
      const paths = iconRef.current?.querySelectorAll('path');
      if (!paths) return;
      iconTweenRef.current?.kill();
      const shape = opening ? RIBBONS.open : RIBBONS.closed;
      iconTweenRef.current = gsap.to(paths, {
        attr: { d: (i: number) => shape[i] },
        duration: reducedMotion ? 0 : opening ? 0.55 : 0.35,
        ease: opening ? 'power4.out' : 'power3.inOut',
        stagger: reducedMotion ? 0 : 0.05,
        overwrite: 'auto',
      });
    },
    [reducedMotion],
  );

  const animateColor = useCallback(
    (opening: boolean) => {
      const btn = toggleBtnRef.current;
      if (!btn) return;
      colorTweenRef.current?.kill();
      if (changeMenuColorOnOpen) {
        colorTweenRef.current = gsap.to(btn, {
          color: opening ? openMenuButtonColor : menuButtonColor,
          delay: reducedMotion ? 0 : 0.18,
          duration: reducedMotion ? 0 : 0.3,
          ease: 'power2.out',
        });
      } else {
        gsap.set(btn, { color: menuButtonColor });
      }
    },
    [openMenuButtonColor, menuButtonColor, changeMenuColorOnOpen, reducedMotion],
  );

  useEffect(() => {
    if (!toggleBtnRef.current) return;
    const color = changeMenuColorOnOpen && openRef.current ? openMenuButtonColor : menuButtonColor;
    gsap.set(toggleBtnRef.current, { color });
  }, [changeMenuColorOnOpen, menuButtonColor, openMenuButtonColor]);

  const animateText = useCallback(
    (opening: boolean) => {
      const inner = textInnerRef.current;
      if (!inner) return;
      textCycleAnimRef.current?.kill();

      const current = opening ? labels.open : labels.close;
      const target = opening ? labels.close : labels.open;
      const seq = [current];
      let last = current;
      for (let i = 0; i < 3; i++) {
        last = last === labels.open ? labels.close : labels.open;
        seq.push(last);
      }
      if (last !== target) seq.push(target);
      seq.push(target);
      setTextLines(seq);

      gsap.set(inner, { yPercent: 0 });
      const finalShift = ((seq.length - 1) / seq.length) * 100;
      textCycleAnimRef.current = gsap.to(inner, {
        yPercent: -finalShift,
        duration: reducedMotion ? 0 : 0.5 + seq.length * 0.07,
        ease: 'power4.out',
      });
    },
    [labels.open, labels.close, reducedMotion],
  );

  const setMenu = useCallback(
    (target: boolean) => {
      if (openRef.current === target) return;
      openRef.current = target;
      setOpen(target);
      if (target) {
        onMenuOpen?.();
        playOpen();
      } else {
        onMenuClose?.();
        playClose();
      }
      animateIcon(target);
      animateColor(target);
      animateText(target);
    },
    [playOpen, playClose, animateIcon, animateColor, animateText, onMenuOpen, onMenuClose],
  );

  const toggleMenu = useCallback(() => setMenu(!openRef.current), [setMenu]);

  // Keyboard: Escape closes and hands focus back to the toggle; opening moves focus into the panel.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('a[href]')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setMenu(false);
      toggleBtnRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setMenu]);

  useEffect(() => {
    if (!closeOnClickAway || !open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || toggleBtnRef.current?.contains(t)) return;
      setMenu(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [closeOnClickAway, open, setMenu]);

  const layers = (() => {
    const raw = colors.length ? colors.slice(0, 4) : ['#1e1e22', '#35353c'];
    if (raw.length >= 3) raw.splice(Math.floor(raw.length / 2), 1);
    return raw;
  })();

  return (
    <div
      className={`${className ? `${className} ` : ''}staggered-menu-wrapper${isFixed ? ' fixed-wrapper' : ''}`}
      style={{ '--sm-accent': accentColor } as CSSProperties}
      data-position={position}
      data-open={open || undefined}
    >
      <div className="sm-scrim" aria-hidden="true" />
      <div ref={preLayersRef} className="sm-prelayers" aria-hidden="true">
        {layers.map((c, i) => (
          <div key={i} className="sm-prelayer" style={{ background: c }} />
        ))}
      </div>
      <header className="staggered-menu-header">
        {logo && <div className="sm-logo">{logo}</div>}
        <button
          ref={toggleBtnRef}
          className="sm-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggleMenu}
          type="button"
        >
          <svg ref={iconRef} className="sm-icon" viewBox="0 0 24 24" aria-hidden="true">
            {RIBBONS.closed.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
          <span className="sm-toggle-textWrap" aria-hidden="true">
            <span ref={textInnerRef} className="sm-toggle-textInner">
              {textLines.map((l, i) => (
                <span className="sm-toggle-line" key={i}>
                  {l}
                </span>
              ))}
            </span>
          </span>
        </button>
      </header>

      <aside id={panelId} ref={panelRef} className="staggered-menu-panel" aria-label="Menu" inert={!open}>
        <nav className="sm-panel-inner">
          {panelHeader && <div className="sm-panel-header sm-fade">{panelHeader}</div>}
          <ul className="sm-panel-list" role="list" data-numbering={displayItemNumbering || undefined}>
            {items.map((it, idx) => (
              <li className="sm-panel-itemWrap" key={it.label + idx}>
                <a
                  className="sm-panel-item"
                  href={it.link}
                  aria-label={it.ariaLabel}
                  aria-current={it.current ? 'page' : undefined}
                  data-index={idx + 1}
                  onClick={(e) => {
                    onItemClick?.(it, e);
                    setMenu(false);
                  }}
                >
                  <span className="sm-panel-itemLabel">
                    {it.label}
                    {it.hint && <small className="sm-panel-itemHint">{it.hint}</small>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {displaySocials && socialItems.length > 0 && (
            <div className="sm-socials">
              <h3 className="sm-socials-title sm-fade">{socialsTitle}</h3>
              <ul className="sm-socials-list" role="list">
                {socialItems.map((s, i) => (
                  <li key={s.label + i} className="sm-socials-item">
                    <a href={s.link} target="_blank" rel="noopener noreferrer" className="sm-socials-link sm-fade">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {footer && <div className="sm-footer sm-fade">{footer}</div>}
        </nav>
      </aside>
    </div>
  );
}

export default StaggeredMenu;
