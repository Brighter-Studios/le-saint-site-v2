import { useEffect, useRef } from 'react';
import './asciiRain.css';

const GLYPHS = '01{}[]<>/\\|=+*#$%&;:?!ｱｲｳｴｵｶｷｸｹｺ'.split('');

interface Props {
  className?: string;
  /** Glyph size in px. */
  size?: number;
  /** Frames per second: the effect stays cheap. */
  fps?: number;
  /** Head and trail colours of each column. */
  head?: string;
  trail?: string;
}

/** Falling ASCII "hack" columns, drawn on a canvas that fills its (clipped) parent. */
export function AsciiRain({ className, size = 13, fps = 14, head = '#f6ecff', trail = '#b982ff' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cols = 0;
    let rows = 0;
    let heads: number[] = [];
    let speeds: number[] = [];
    let raf = 0;
    let last = 0;
    let visible = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(1, Math.floor(w / size));
      rows = Math.max(1, Math.ceil(h / size));
      heads = Array.from({ length: cols }, () => Math.random() * rows * -1);
      speeds = Array.from({ length: cols }, () => 0.35 + Math.random() * 0.9);
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || t - last < 1000 / fps) return;
      last = t;
      // Fade the previous frame so every column leaves a trail.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgb(0 0 0 / 0.16)';
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = `${size - 1}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
      ctx.textBaseline = 'top';
      for (let c = 0; c < cols; c++) {
        const y = Math.floor(heads[c]);
        if (y >= 0 && y < rows) {
          const g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
          ctx.fillStyle = head;
          ctx.fillText(g, c * size, y * size);
          if (y > 0) {
            ctx.fillStyle = trail;
            ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], c * size, (y - 1) * size);
          }
        }
        heads[c] += speeds[c];
        if (heads[c] > rows + 6) {
          heads[c] = -Math.random() * rows * 0.6;
          speeds[c] = 0.35 + Math.random() * 0.9;
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    if (still) {
      for (let i = 0; i < 30; i++) frame(i * 1000);
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [size, fps, head, trail]);

  return <canvas ref={ref} className={`bv-ascii ${className ?? ''}`} aria-hidden="true" />;
}
