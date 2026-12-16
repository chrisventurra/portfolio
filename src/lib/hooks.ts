import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

// ── Reduced motion ───────────────────────────────────────────
const RM_QUERY = '(prefers-reduced-motion: reduce)';
function subscribeRM(cb: () => void) {
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
/** True when the visitor asked their OS for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeRM,
    () => window.matchMedia(RM_QUERY).matches,
    () => false,
  );
}

// ── Hash routing ─────────────────────────────────────────────
// Routes look like  #/projects/parr  or  #about . Hash routing needs no
// server setup, so the built site works on GitHub Pages, Netlify, etc.
function subscribeHash(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}
export function useHash(): string {
  return useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
}

// ── In view ──────────────────────────────────────────────────
/** Returns [ref, isInView]. `once` keeps it true after first appearance. */
export function useInView<T extends Element>(
  options: { once?: boolean; rootMargin?: string; threshold?: number } = {},
): [RefObject<T | null>, boolean] {
  const { once = false, rootMargin = '0px', threshold = 0 } = options;
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { rootMargin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once, rootMargin, threshold]);
  return [ref, inView];
}

// ── Device quality tier ──────────────────────────────────────
export type Tier = 'high' | 'low';
/** Rough guess at how much GPU work this device can take. */
export function getTier(): Tier {
  const small = window.matchMedia('(max-width: 760px)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (small || coarse || cores <= 4 || mem <= 4) return 'low';
  return 'high';
}

/** Path helper: turns 'media/x.jpg' into a URL that works under any base path. */
export function asset(path: string): string {
  if (/^(https?:|data:|mailto:|tel:)/.test(path)) return path;
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}
