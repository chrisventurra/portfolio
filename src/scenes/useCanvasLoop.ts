import { useEffect, useRef } from 'react';

export interface FrameInfo {
  ctx: CanvasRenderingContext2D;
  /** CSS pixel size of the canvas */
  w: number;
  h: number;
  /** seconds since last frame (clamped) */
  dt: number;
  /** seconds since start */
  t: number;
}

/**
 * Runs `draw` every animation frame on a crisp, auto-resizing 2D canvas.
 * The loop only runs while `active` is true (e.g. scene on screen), and
 * it always draws at least one frame so a paused scene is never blank.
 */
export function useCanvasLoop(
  draw: (f: FrameInfo) => void,
  { active = true, maxDpr = 2 }: { active?: boolean; maxDpr?: number } = {},
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const tRef = useRef(0);

  // Keep the canvas backing store matched to its CSS size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      size.current = { w: r.width, h: r.height, dpr };
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      paint(0);
    };
    const paint = (dt: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { w, h, dpr } = size.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height); // canvases are translucent, so clear each frame
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current({ ctx, w, h, dt, t: tRef.current });
    };
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    fit();

    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      tRef.current += dt;
      paint(dt);
    };
    if (active) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active, maxDpr]);

  return canvasRef;
}

// ── small drawing helpers shared by the scenes ────────────────

export const INK = {
  bg: 'rgba(14, 14, 16, 0.35)', // translucent: the panel behind shows through
  grid: 'rgba(255,255,255,0.045)',
  gridMajor: 'rgba(255,255,255,0.08)',
  line: '#bfc3c7',
  bright: '#eeeeee',
  dim: '#6b6e72',
  faint: '#3a3a3a',
  text: '#a3a3a3',
};

export function mono(ctx: CanvasRenderingContext2D, size = 10.5) {
  ctx.font = `${size}px 'IBM Plex Mono', ui-monospace, monospace`;
}

/** Diagonal hatch fill inside the current path (engraving look). */
export function hatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  gap = 5,
  color = 'rgba(191,195,199,0.35)',
) {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -h; i < w + h; i += gap) {
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
  }
  ctx.stroke();
  ctx.restore();
}
