import { useCallback, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { INK, hatch, mono, useCanvasLoop } from './useCanvasLoop';
import { useInView, useReducedMotion } from '../lib/hooks';

/**
 * PARR navigation simulation (illustrative).
 * A top-down room map. Pick a destination → A* plans a path on an
 * inflated occupancy grid → the robot drives it with a simple
 * pursuit controller → holds 3 s at the goal → returns to the user.
 * This mirrors PARR's gesture mission, but it is a simulation, not
 * recorded robot data.
 */

// ── world (meters) ────────────────────────────────────────────
const W = 10;
const H = 6.25;
const RES = 0.1; // occupancy grid cell size
const GW = Math.round(W / RES);
const GH = Math.round(H / RES);
const ROBOT_R = 0.17; // TurtleBot 4 is ~0.34 m across
const SIM_SPEED = 2.5; // sim runs faster than real time (shown on screen)
const INFLATE = ROBOT_R + 0.12;

type Rect = { x: number; y: number; w: number; h: number; name?: string };
const OBSTACLES: Rect[] = [
  { x: 0, y: 0, w: 2.2, h: 0.7, name: 'BENCH' },
  { x: 3.4, y: 2.2, w: 1.3, h: 1.6, name: 'TABLE' },
  { x: 6.3, y: 0, w: 0.8, h: 2.3, name: 'SHELF' },
  { x: 7.9, y: 3.7, w: 2.1, h: 0.8, name: 'DESK' },
  { x: 1.4, y: 4.5, w: 0.7, h: 0.7 },
  { x: 5.6, y: 4.9, w: 0.6, h: 0.6 },
  { x: 8.6, y: 1.4, w: 0.55, h: 0.55 },
];
const HOME = { x: 1.0, y: 2.6, psi: 0 };
const USER = { x: 0.45, y: 2.25 };
const WAYPOINTS = [
  { label: 'Waypoint 1', x: 8.9, y: 0.65 },
  { label: 'Waypoint 2', x: 7.0, y: 5.6 },
];

function buildGrid(inflate: number) {
  const g = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = (i + 0.5) * RES;
      const y = (j + 0.5) * RES;
      let occ = x < inflate || y < inflate || x > W - inflate || y > H - inflate;
      for (const o of OBSTACLES) {
        const dx = Math.max(o.x - x, 0, x - (o.x + o.w));
        const dy = Math.max(o.y - y, 0, y - (o.y + o.h));
        if (dx * dx + dy * dy < inflate * inflate) occ = true;
      }
      g[j * GW + i] = occ ? 1 : 0;
    }
  return g;
}

const cell = (x: number, y: number) => [Math.floor(x / RES), Math.floor(y / RES)] as const;

/** A* on an 8-connected grid. Returns world-coordinate waypoints or null. */
function astar(grid: Uint8Array, sx: number, sy: number, gx: number, gy: number) {
  const [si, sj] = cell(sx, sy);
  const [gi, gj] = cell(gx, gy);
  const idx = (i: number, j: number) => j * GW + i;
  const start = idx(si, sj);
  const goal = idx(gi, gj);
  if (grid[goal]) return null;
  const g = new Float32Array(GW * GH).fill(Infinity);
  const came = new Int32Array(GW * GH).fill(-1);
  const closed = new Uint8Array(GW * GH);
  const heap: [number, number][] = []; // [f, index], small binary heap
  const push = (f: number, n: number) => {
    heap.push([f, n]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const end = heap.pop()!;
    if (heap.length) {
      heap[0] = end;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  const hfun = (i: number, j: number) => {
    const dx = Math.abs(i - gi);
    const dy = Math.abs(j - gj);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy); // octile distance
  };
  g[start] = 0;
  push(hfun(si, sj), start);
  while (heap.length) {
    const [, n] = pop();
    if (closed[n]) continue;
    if (n === goal) break;
    closed[n] = 1;
    const i = n % GW;
    const j = (n / GW) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const m = idx(ni, nj);
        if (grid[m] || closed[m]) continue;
        if (di && dj && (grid[idx(i + di, j)] || grid[idx(i, j + dj)])) continue; // no corner cutting
        const ng = g[n] + (di && dj ? Math.SQRT2 : 1);
        if (ng < g[m]) {
          g[m] = ng;
          came[m] = n;
          push(ng + hfun(ni, nj), m);
        }
      }
  }
  if (came[goal] < 0 && goal !== start) return null;
  const cells: number[] = [];
  for (let n = goal; n !== -1; n = came[n]) cells.push(n);
  cells.reverse();
  const pts = cells.map((n) => ({ x: ((n % GW) + 0.5) * RES, y: (((n / GW) | 0) + 0.5) * RES }));
  pts[0] = { x: sx, y: sy };
  pts[pts.length - 1] = { x: gx, y: gy };
  return smooth(grid, pts);
}

/** Line-of-sight shortcutting: drop points while the straight segment stays free. */
function smooth(grid: Uint8Array, pts: { x: number; y: number }[]) {
  const free = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (RES * 0.5));
    for (let k = 0; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const y = a.y + ((b.y - a.y) * k) / n;
      const [i, j] = cell(x, y);
      if (grid[j * GW + i]) return false;
    }
    return true;
  };
  const out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !free(pts[a], pts[b])) b--;
    out.push(pts[b]);
    a = b;
  }
  return out;
}

/** Distance along a ray to the nearest wall/obstacle (for the LiDAR picture). */
function raycast(x: number, y: number, ang: number, max: number) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  let best = max;
  const slab = (r: Rect) => {
    let t0 = -Infinity;
    let t1 = Infinity;
    for (const [o, d, lo, hi] of [
      [x, dx, r.x, r.x + r.w],
      [y, dy, r.y, r.y + r.h],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) return;
      } else {
        let a = (lo - o) / d;
        let b = (hi - o) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);
      }
    }
    if (t1 >= t0 && t0 > 0 && t0 < best) best = t0;
  };
  OBSTACLES.forEach(slab);
  // room walls
  if (dx > 0) best = Math.min(best, (W - x) / dx);
  if (dx < 0) best = Math.min(best, -x / dx);
  if (dy > 0) best = Math.min(best, (H - y) / dy);
  if (dy < 0) best = Math.min(best, -y / dy);
  return best;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Mode = 'idle' | 'driving' | 'hold' | 'returning';
const MODE_TEXT: Record<Mode, string> = {
  idle: 'Following user · waiting for a destination',
  driving: 'Driving to goal',
  hold: 'At goal · holding 3 s',
  returning: 'Returning to user',
};

export default function NavigationScene({ compact = false }: { compact?: boolean }) {
  const [wrapRef, inView] = useInView<HTMLDivElement>({ rootMargin: '100px' });
  const reduced = useReducedMotion();
  const grid = useMemo(() => buildGrid(INFLATE), []);
  const [mode, setMode] = useState<Mode>('idle');
  const [message, setMessage] = useState('');

  const sim = useRef({
    pose: { ...HOME },
    path: null as { x: number; y: number }[] | null,
    goal: null as { x: number; y: number } | null,
    holdT: 0,
    mode: 'idle' as Mode,
    v: 0,
    trail: [] as { x: number; y: number }[],
    view: { s: 1, ox: 0, oy: 0 },
  });

  const layer = useRef<HTMLCanvasElement | null>(null);
  const layerKey = useRef('');

  const setModeBoth = (m: Mode) => {
    sim.current.mode = m;
    setMode(m);
  };

  const sendTo = useCallback(
    (x: number, y: number, label?: string) => {
      const s = sim.current;
      if (s.mode === 'driving' || s.mode === 'returning' || s.mode === 'hold') {
        setMessage('Robot is busy. Wait for it to return, or press Reset.');
        return;
      }
      const path = astar(grid, s.pose.x, s.pose.y, x, y);
      if (!path) {
        setMessage('No safe path there: that spot is inside an obstacle’s safety margin.');
        return;
      }
      s.goal = { x, y };
      s.path = path;
      s.trail = [];
      setMessage(`${label ?? 'Goal'} selected · path planned with ${path.length - 1} segment${path.length > 2 ? 's' : ''}.`);
      setModeBoth('driving');
    },
    [grid],
  );

  const reset = () => {
    const s = sim.current;
    s.pose = { ...HOME };
    s.path = null;
    s.goal = null;
    s.trail = [];
    s.v = 0;
    setMessage('Reset.');
    setModeBoth('idle');
  };

  const onPointer = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const { s: sc, ox, oy } = sim.current.view;
    const x = (e.clientX - r.left - ox) / sc;
    const y = (e.clientY - r.top - oy) / sc;
    if (x < 0 || y < 0 || x > W || y > H) return;
    sendTo(x, y, 'Map point');
  };

  const canvasRef = useCanvasLoop(
    ({ ctx, w, h, dt, t }) => {
      const s = sim.current;
      // ── simulate ──────────────────────────────────────────
      const step = (dtt: number) => {
        const p = s.pose;
        if ((s.mode === 'driving' || s.mode === 'returning') && s.path) {
          // Pure-pursuit style: find the closest point on the path, then
          // aim at the point 0.45 m further along it.
          const path = s.path;
          let best = Infinity;
          let bk = 0;
          let bu = 0;
          for (let k = 0; k < path.length - 1; k++) {
            const a = path[k];
            const b = path[k + 1];
            const L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1e-9;
            const u = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L2));
            const d = Math.hypot(a.x + (b.x - a.x) * u - p.x, a.y + (b.y - a.y) * u - p.y);
            if (d < best) {
              best = d;
              bk = k;
              bu = u;
            }
          }
          let target = path[path.length - 1];
          let rem = 0.45;
          for (let k = bk, u = bu; k < path.length - 1; k++, u = 0) {
            const a = path[k];
            const b = path[k + 1];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
            const avail = (1 - u) * segLen;
            if (rem <= avail) {
              const f = u + rem / segLen;
              target = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
              break;
            }
            rem -= avail;
          }
          const end = s.path[s.path.length - 1];
          const rho = Math.hypot(end.x - p.x, end.y - p.y);
          const ePsi = wrap(Math.atan2(target.y - p.y, target.x - p.x) - p.psi);
          // ω = k_ψ·e_ψ ; v = k_ρ·ρ, slowed when misaligned (as on PARR)
          const omega = Math.max(-1.8, Math.min(1.8, 2.6 * ePsi));
          const vCmd = Math.min(0.42, 0.9 * rho) * Math.max(0, Math.cos(ePsi)) ** 2;
          s.v += (vCmd - s.v) * Math.min(1, dtt * 6);
          p.psi = wrap(p.psi + omega * dtt);
          p.x += s.v * Math.cos(p.psi) * dtt;
          p.y += s.v * Math.sin(p.psi) * dtt;
          if (s.trail.length === 0 || Math.hypot(s.trail[s.trail.length - 1].x - p.x, s.trail[s.trail.length - 1].y - p.y) > 0.05)
            s.trail.push({ x: p.x, y: p.y });
          if (rho < 0.06) {
            s.v = 0;
            if (s.mode === 'driving') {
              s.holdT = 3;
              setModeBoth('hold');
              setMessage('Goal reached. Holding for 3 seconds.');
            } else {
              s.path = null;
              s.goal = null;
              setModeBoth('idle');
              setMessage('Returned to the user. Ready for the next command.');
            }
          }
        } else if (s.mode === 'hold') {
          s.holdT -= dtt;
          if (s.holdT <= 0) {
            const back = astar(grid, p.x, p.y, HOME.x, HOME.y);
            s.path = back;
            s.trail = [];
            setModeBoth('returning');
            setMessage('Hold complete. Returning to the user.');
          }
        } else if (s.mode === 'idle') {
          // Gently face the user while idle (following behavior).
          const face = Math.atan2(USER.y - p.y, USER.x - p.x);
          p.psi = wrap(p.psi + wrap(face - p.psi) * Math.min(1, dtt * 2));
        }
      };
      const sub = 6;
      for (let k = 0; k < sub; k++) step((dt * SIM_SPEED) / sub);

      // ── draw ──────────────────────────────────────────────
      const pad = compact ? 14 : 22;
      const sc = Math.min((w - pad * 2) / W, (h - pad * 2 - 26) / H);
      const ox = (w - W * sc) / 2;
      const oy = pad + 4;
      s.view = { s: sc, ox, oy };
      const X = (x: number) => ox + x * sc;
      const Y = (y: number) => oy + y * sc;

      // Static map (grid, safety margins, walls, obstacles) is drawn once
      // to an offscreen canvas and reused every frame.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const key = `${w}x${h}x${dpr}x${compact}`;
      if (!layer.current || layerKey.current !== key) {
        const off = document.createElement('canvas');
        off.width = Math.round(w * dpr);
        off.height = Math.round(h * dpr);
        const sc2 = off.getContext('2d')!;
        sc2.setTransform(dpr, 0, 0, dpr, 0, 0);
        sc2.fillStyle = INK.bg;
        sc2.fillRect(0, 0, w, h);

        // grid: 0.5 m minor, 1 m major
        sc2.lineWidth = 1;
        for (let gx = 0; gx <= W + 1e-6; gx += 0.5) {
          sc2.strokeStyle = Math.abs(gx % 1) < 1e-6 ? INK.gridMajor : INK.grid;
          sc2.beginPath();
          sc2.moveTo(Math.round(X(gx)) + 0.5, Y(0));
          sc2.lineTo(Math.round(X(gx)) + 0.5, Y(H));
          sc2.stroke();
        }
        for (let gy = 0; gy <= H + 1e-6; gy += 0.5) {
          sc2.strokeStyle = Math.abs(gy % 1) < 1e-6 ? INK.gridMajor : INK.grid;
          sc2.beginPath();
          sc2.moveTo(X(0), Math.round(Y(gy)) + 0.5);
          sc2.lineTo(X(W), Math.round(Y(gy)) + 0.5);
          sc2.stroke();
        }

        // inflated safety margin (very faint)
        sc2.fillStyle = 'rgba(191,195,199,0.035)';
        for (let j = 0; j < GH; j++)
          for (let i = 0; i < GW; i++) if (grid[j * GW + i]) sc2.fillRect(X(i * RES), Y(j * RES), sc * RES + 0.5, sc * RES + 0.5);

        // walls
        sc2.strokeStyle = INK.line;
        sc2.lineWidth = 1.5;
        sc2.strokeRect(X(0), Y(0), W * sc, H * sc);

        // obstacles, hatched like an engraving
        mono(sc2, 9);
        for (const o of OBSTACLES) {
          sc2.beginPath();
          sc2.rect(X(o.x), Y(o.y), o.w * sc, o.h * sc);
          sc2.fillStyle = '#121212';
          sc2.fill();
          hatch(sc2, X(o.x), Y(o.y), o.w * sc, o.h * sc, 5, 'rgba(191,195,199,0.28)');
          sc2.strokeStyle = INK.dim;
          sc2.lineWidth = 1;
          sc2.strokeRect(X(o.x) + 0.5, Y(o.y) + 0.5, o.w * sc - 1, o.h * sc - 1);
          if (o.name && !compact) {
            sc2.fillStyle = INK.text;
            sc2.fillText(o.name, X(o.x) + 5, Y(o.y + o.h) - 5);
          }
        }
        layer.current = off;
        layerKey.current = key;
      }
      ctx.drawImage(layer.current, 0, 0, w, h);

      // waypoint markers
      WAYPOINTS.forEach((wp, k) => {
        ctx.strokeStyle = INK.dim;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.arc(X(wp.x), Y(wp.y), 0.22 * sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = INK.text;
        mono(ctx, 9.5);
        ctx.fillText(`WP${k + 1}`, X(wp.x) + 0.28 * sc, Y(wp.y) + 3);
      });

      // user + home
      ctx.fillStyle = INK.bright;
      ctx.beginPath();
      ctx.arc(X(USER.x), Y(USER.y), 0.13 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9c75a'; // the yellow ball (a little real color)
      ctx.beginPath();
      ctx.arc(X(USER.x + 0.2), Y(USER.y + 0.08), 0.05 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK.text;
      mono(ctx, 9.5);
      ctx.fillText('USER', X(USER.x) - 12, Y(USER.y) - 0.22 * sc);

      // trail
      if (s.trail.length > 1) {
        ctx.strokeStyle = 'rgba(238,238,238,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        s.trail.forEach((q, k) => (k ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y))));
        ctx.stroke();
      }

      // planned path
      if (s.path) {
        ctx.strokeStyle = INK.bright;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = reduced ? 0 : -t * 18;
        ctx.beginPath();
        s.path.forEach((q, k) => (k ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y))));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = INK.bright;
        s.path.slice(1, -1).forEach((q) => ctx.fillRect(X(q.x) - 2, Y(q.y) - 2, 4, 4));
        if (!compact && s.path.length > 1) {
          const m = s.path[Math.min(1, s.path.length - 1)];
          const a = s.path[0];
          ctx.fillStyle = INK.text;
          mono(ctx, 9.5);
          ctx.fillText('PLANNED PATH', X((a.x + m.x) / 2) + 6, Y((a.y + m.y) / 2) + 16);
        }
      }

      // goal
      if (s.goal) {
        const gx = X(s.goal.x);
        const gy = Y(s.goal.y);
        ctx.strokeStyle = INK.bright;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy, 0.16 * sc, 0, Math.PI * 2);
        ctx.moveTo(gx - 0.28 * sc, gy);
        ctx.lineTo(gx + 0.28 * sc, gy);
        ctx.moveTo(gx, gy - 0.28 * sc);
        ctx.lineTo(gx, gy + 0.28 * sc);
        ctx.stroke();
        ctx.fillStyle = INK.bright;
        mono(ctx, 9.5);
        ctx.fillText('GOAL', gx + 0.32 * sc, gy - 0.18 * sc);
      }

      // robot
      const p = s.pose;
      const rx = X(p.x);
      const ry = Y(p.y);

      // LiDAR: rays + hit points
      const rays = compact ? 48 : 90;
      for (let k = 0; k < rays; k++) {
        const ang = p.psi + (k / rays) * Math.PI * 2;
        const d = raycast(p.x, p.y, ang, 3.5);
        const hx = X(p.x + Math.cos(ang) * d);
        const hy = Y(p.y + Math.sin(ang) * d);
        ctx.strokeStyle = 'rgba(191,195,199,0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        if (d < 3.5) {
          ctx.fillStyle = 'rgba(238,238,238,0.75)';
          ctx.fillRect(hx - 1, hy - 1, 2, 2);
        }
      }
      // safety: stop radius 0.40 m (dashed)
      ctx.strokeStyle = 'rgba(191,195,199,0.35)';
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(rx, ry, 0.4 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // camera field of view (OAK-D ~ 70°), drawn to ~1.2 m (ball range)
      const fov = (70 * Math.PI) / 180;
      ctx.fillStyle = 'rgba(238,238,238,0.06)';
      ctx.strokeStyle = 'rgba(238,238,238,0.3)';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.arc(rx, ry, 1.2 * sc, p.psi - fov / 2, p.psi + fov / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // body
      ctx.fillStyle = '#1b1b1b';
      ctx.strokeStyle = INK.bright;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, ROBOT_R * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath(); // bumper arc
      ctx.arc(rx, ry, ROBOT_R * sc * 0.78, p.psi - 1.2, p.psi + 1.2);
      ctx.stroke();
      // pose arrow
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(p.psi) * ROBOT_R * sc * 1.9, ry + Math.sin(p.psi) * ROBOT_R * sc * 1.9);
      ctx.stroke();

      if (!compact) {
        mono(ctx, 9.5);
        ctx.fillStyle = INK.text;
        const camX = rx + Math.cos(p.psi) * 1.25 * sc;
        const camY = ry + Math.sin(p.psi) * 1.25 * sc;
        ctx.fillText('CAMERA', camX + 4, camY + 3);
        ctx.fillText('LIDAR', rx + 0.36 * sc, ry - 0.36 * sc);
        const tw2 = ctx.measureText('ROBOT POSE').width;
        ctx.fillText('ROBOT POSE', rx - tw2 / 2, ry + 0.4 * sc + 26);
      }

      // readout strip
      mono(ctx, 10);
      ctx.fillStyle = INK.text;
      const deg = (((-p.psi * 180) / Math.PI + 720) % 360).toFixed(0).padStart(3, ' '); // y is flipped on screen
      const pose = `x ${p.x.toFixed(2)} m   y ${(H - p.y).toFixed(2)} m   ψ ${deg}°`;
      ctx.fillText(pose, X(0), h - 10);
      const st = `${s.mode === 'hold' ? `HOLD ${Math.max(0, s.holdT).toFixed(1)} s` : s.mode.toUpperCase()}   ·   TIME ×${SIM_SPEED}`;
      const tw = ctx.measureText(st).width;
      ctx.fillStyle = INK.bright;
      ctx.fillText(st, X(W) - tw, h - 10);
    },
    { active: inView },
  );

  return (
    <div className={`scene scene--nav ${compact ? 'is-compact' : ''}`} ref={wrapRef}>
      <div className="scene__bar">
        <span className="label label--bright">Simulation · PARR navigation</span>
        <span className="label">Illustrative, not recorded robot data</span>
      </div>
      <canvas
        ref={canvasRef}
        className="scene__canvas scene__canvas--click"
        onPointerDown={onPointer}
        role="img"
        aria-label="Top-down simulated room map with a TurtleBot-style robot, its camera field of view, LiDAR rays, obstacles, waypoints and the planned path. Use the buttons below to send the robot to a waypoint, or click a free spot on the map."
      />
      <div className="scene__controls">
        {WAYPOINTS.map((wp, k) => (
          <button key={wp.label} type="button" className="btn btn--sm" onClick={() => sendTo(wp.x, wp.y, wp.label)}>
            {k === 0 ? '☝ ' : '✌ '}
            {wp.label}
          </button>
        ))}
        <button type="button" className="btn btn--sm btn--ghost" onClick={reset}>
          Reset
        </button>
        <span className="scene__hint label">or click the map</span>
      </div>
      <p className="scene__status" aria-live="polite">
        <span className="label label--bright">{MODE_TEXT[mode]}</span>
        {message && <span className="scene__msg">{message}</span>}
      </p>
    </div>
  );
}
