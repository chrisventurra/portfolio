import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { INK, mono, useCanvasLoop } from './useCanvasLoop';
import { useInView, useReducedMotion } from '../lib/hooks';

/**
 * Torev magnetic-field scan (illustrative).
 *
 * A tiny painter's-algorithm 3D renderer on a 2D canvas:
 *   world → rotate by azimuth → tilt by elevation → orthographic screen
 * Faces are sorted back-to-front and shaded with a fixed studio light.
 * The probe follows a cylindrical (r, θ, z) raster like the real system
 * (68° sweep), and each sample adds a point colored by a SIMULATED field.
 *
 * To show your real CAD instead, export a GLB and set `model` on the
 * project in data/projects.ts (see README).
 */

type V3 = [number, number, number];
interface Face {
  pts: V3[];
  n: V3; // outward normal (world space)
  color: V3; // base color 0..1
  spec?: number;
  layer: 0 | 1; // 0 = motor (drawn before points), 1 = gantry (after)
  order?: number; // assembly order: lower parts first (fixes painter's-sort errors on big faces)
  edge?: number; // edge line alpha
}

// ── geometry builders ─────────────────────────────────────────
const rotZ = (p: V3, a: number): V3 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];

function cylinder(r: number, z0: number, z1: number, seg: number, color: V3, opts: Partial<Face> & { colorFn?: (i: number) => V3; spin?: number; caps?: boolean } = {}): Face[] {
  const out: Face[] = [];
  const spin = opts.spin ?? 0;
  const ring = (z: number) => Array.from({ length: seg }, (_, i) => {
    const a = (i / seg) * Math.PI * 2 + spin;
    return [Math.cos(a) * r, Math.sin(a) * r, z] as V3;
  });
  const lo = ring(z0);
  const hi = ring(z1);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const am = ((i + 0.5) / seg) * Math.PI * 2 + spin;
    out.push({ pts: [lo[i], lo[j], hi[j], hi[i]], n: [Math.cos(am), Math.sin(am), 0], color: opts.colorFn ? opts.colorFn(i) : color, spec: opts.spec ?? 0.6, layer: opts.layer ?? 0, edge: 0 });
  }
  if (opts.caps !== false) {
    out.push({ pts: hi, n: [0, 0, 1], color, spec: opts.spec ?? 0.6, layer: opts.layer ?? 0, edge: opts.edge ?? 0.35 });
    out.push({ pts: lo.slice().reverse(), n: [0, 0, -1], color, spec: 0.2, layer: opts.layer ?? 0 });
  }
  return out;
}

function box(c: V3, size: V3, color: V3, rotation = 0, layer: 0 | 1 = 0, spec = 0.5): Face[] {
  const [hx, hy, hz] = size.map((v) => v / 2) as V3;
  const P = (x: number, y: number, z: number): V3 => {
    const q = rotZ([x, y, z], rotation);
    return [q[0] + c[0], q[1] + c[1], q[2] + c[2]];
  };
  const N = (x: number, y: number, z: number): V3 => rotZ([x, y, z], rotation);
  return [
    { pts: [P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)], n: N(0, 0, 1), color, layer, spec, edge: 0.3 },
    { pts: [P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz), P(hx, -hy, -hz)], n: N(0, 0, -1), color, layer, spec },
    { pts: [P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), P(hx, -hy, hz)], n: N(1, 0, 0), color, layer, spec, edge: 0.15 },
    { pts: [P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz)], n: N(-1, 0, 0), color, layer, spec, edge: 0.15 },
    { pts: [P(-hx, hy, -hz), P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz)], n: N(0, 1, 0), color, layer, spec, edge: 0.15 },
    { pts: [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz)], n: N(0, -1, 0), color, layer, spec, edge: 0.15 },
  ];
}

// ── materials ─────────────────────────────────────────────────
const STEEL: V3 = [0.52, 0.54, 0.56];
const DARK: V3 = [0.16, 0.165, 0.17];
const BLACK: V3 = [0.09, 0.09, 0.095];
const COPPER: V3 = [0.46, 0.33, 0.25]; // muted, so the site stays mostly monochrome
const ALU: V3 = [0.7, 0.71, 0.73];

// ── simulated field (illustrative only) ───────────────────────
const COILS = 12;
const COIL_R = 0.7;
function fieldBz(x: number, y: number, z: number) {
  // Each coil ≈ a small current loop: Bz ~ zc / (ρ² + zc²)^1.5,
  // alternating polarity around the stator.
  let b = 0;
  for (let k = 0; k < COILS; k++) {
    const a = (k / COILS) * Math.PI * 2;
    const dx = x - Math.cos(a) * COIL_R;
    const dy = y - Math.sin(a) * COIL_R;
    const zc = z + 0.06;
    b += (k % 2 ? -1 : 1) * zc / Math.pow(dx * dx + dy * dy + zc * zc, 1.5);
  }
  return b;
}

// restrained diverging scale: steel blue ← gray → muted copper
function fieldColor(v: number): string {
  const t = Math.max(-1, Math.min(1, v));
  const mid = [120, 122, 125];
  const pos = [205, 140, 95];
  const neg = [105, 145, 180];
  const e = t > 0 ? pos : neg;
  const k = Math.abs(t) ** 0.6;
  const c = mid.map((m, i) => Math.round(m + (e[i] - m) * k));
  return `rgba(${c[0]},${c[1]},${c[2]},${0.35 + 0.65 * k})`;
}

// scan raster: z levels × θ steps × r steps (serpentine in r)
const SWEEP = (68 * Math.PI) / 180;
const Z_LEVELS = [0.62, 0.44, 0.3];
const TH_STEPS = 15;
const R_STEPS = 12;
const R_MIN = 0.28;
const R_MAX = 1.12;
function buildRaster() {
  const pts: { r: number; th: number; z: number }[] = [];
  Z_LEVELS.forEach((z) => {
    for (let i = 0; i < TH_STEPS; i++) {
      const th = -SWEEP / 2 + (SWEEP * i) / (TH_STEPS - 1);
      for (let j = 0; j < R_STEPS; j++) {
        const jj = i % 2 ? R_STEPS - 1 - j : j;
        pts.push({ r: R_MIN + ((R_MAX - R_MIN) * jj) / (R_STEPS - 1), th, z });
      }
    }
  });
  return pts;
}

const PARK = { r: 1.3, th: -SWEEP / 2, z: 0.95 };

export default function MotorScanScene({ compact = false }: { compact?: boolean }) {
  const [wrapRef, inView] = useInView<HTMLDivElement>({ rootMargin: '100px' });
  const reduced = useReducedMotion();
  const raster = useMemo(buildRaster, []);
  // Normalize to the 92nd percentile so a few peak values don't wash
  // everything else out to gray.
  const bMax = useMemo(() => {
    const v = raster.map((p) => Math.abs(fieldBz(p.r * Math.cos(p.th), p.r * Math.sin(p.th), p.z))).sort((a, b) => a - b);
    return v[Math.floor(v.length * 0.92)] || 1;
  }, [raster]);

  const [running, setRunning] = useState(false);
  const [autoRotate, setAutoRotate] = useState(!reduced);
  const [count, setCount] = useState(0);
  useEffect(() => setAutoRotate(!reduced), [reduced]);

  const st = useRef({
    az: -0.9,
    el: 0.52,
    rotor: 0,
    probe: { ...PARK },
    idx: 0,
    dwell: 0,
    samples: [] as { p: V3; v: number }[],
    drag: null as null | { x: number; y: number; az: number; el: number },
    running: false,
    auto: true,
    lastCount: 0,
  });
  st.current.running = running;
  st.current.auto = autoRotate;

  const reset = () => {
    const s = st.current;
    s.samples = [];
    s.idx = 0;
    s.probe = { ...PARK };
    setCount(0);
    setRunning(false);
  };
  const run = () => {
    const s = st.current;
    if (s.idx >= raster.length) {
      s.samples = [];
      s.idx = 0;
      setCount(0);
    }
    setRunning(true);
  };

  // pointer drag to rotate
  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    st.current.drag = { x: e.clientX, y: e.clientY, az: st.current.az, el: st.current.el };
  };
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const d = st.current.drag;
    if (!d) return;
    st.current.az = d.az - (e.clientX - d.x) * 0.008;
    st.current.el = Math.max(0.15, Math.min(1.15, d.el + (e.clientY - d.y) * 0.005));
  };
  const onUp = () => {
    st.current.drag = null;
  };
  const onKey = (e: RKeyboardEvent) => {
    const s = st.current;
    if (e.key === 'ArrowLeft') s.az += 0.12;
    else if (e.key === 'ArrowRight') s.az -= 0.12;
    else if (e.key === 'ArrowUp') s.el = Math.min(1.15, s.el + 0.08);
    else if (e.key === 'ArrowDown') s.el = Math.max(0.15, s.el - 0.08);
    else return;
    e.preventDefault();
  };

  const canvasRef = useCanvasLoop(
    ({ ctx, w, h, dt }) => {
      const s = st.current;

      // ── animate ─────────────────────────────────────────
      if (s.auto && !s.drag) s.az += dt * 0.12;
      if (!reduced) s.rotor += dt * 0.35;

      if (s.running && s.idx < raster.length) {
        const tgt = raster[s.idx];
        const p = s.probe;
        // each axis moves at its own max speed, like separate motors
        const mv = (cur: number, to: number, vmax: number) => {
          const d = to - cur;
          const stp = vmax * dt;
          return Math.abs(d) <= stp ? to : cur + Math.sign(d) * stp;
        };
        const speed = compact ? 1.6 : 1;
        p.th = mv(p.th, tgt.th, 1.4 * speed);
        p.r = mv(p.r, tgt.r, 2.6 * speed);
        p.z = mv(p.z, tgt.z, 0.9 * speed);
        if (p.th === tgt.th && p.r === tgt.r && p.z === tgt.z) {
          s.dwell += dt;
          if (s.dwell > 0.012) {
            s.dwell = 0;
            const x = p.r * Math.cos(p.th);
            const y = p.r * Math.sin(p.th);
            s.samples.push({ p: [x, y, p.z], v: fieldBz(x, y, p.z) / bMax });
            s.idx++;
            if (s.idx >= raster.length) {
              setRunning(false);
              s.probe = { ...p };
            }
          }
        }
      }
      if (s.samples.length !== s.lastCount && (s.samples.length % 6 === 0 || s.samples.length === raster.length || s.samples.length === 0)) {
        s.lastCount = s.samples.length;
        setCount(s.samples.length);
      }

      // ── build scene ─────────────────────────────────────
      const faces: Face[] = [];
      // Each group gets an assembly order; within a group faces are depth-sorted.
      const tag = (fs: Face[], order: number) => fs.map((f) => ({ ...f, order }));
      // base plinth
      faces.push(...tag(cylinder(1.45, -0.5, -0.36, 48, BLACK, { spec: 0.3, edge: 0.25 }), 0));
      // rotor disc: segmented side band rotates with the rotor (rotating assembly)
      faces.push(
        ...tag(
          cylinder(1.18, -0.36, -0.2, 48, DARK, {
            spin: s.rotor,
            colorFn: (i) => (i % 4 < 2 ? STEEL : DARK),
            spec: 0.9,
            edge: 0.3,
          }),
          1,
        ),
      );
      // stator back iron
      faces.push(...tag(cylinder(1.06, -0.2, -0.06, 48, DARK, { spec: 0.7, edge: 0.4 }), 2));
      // coils (muted copper windings on steel cores)
      for (let k = 0; k < COILS; k++) {
        const a = (k / COILS) * Math.PI * 2;
        faces.push(...tag(box([Math.cos(a) * COIL_R, Math.sin(a) * COIL_R, 0.04], [0.4, 0.27, 0.2], COPPER, a, 0, 0.7), 3));
        faces.push(...tag(box([Math.cos(a) * COIL_R, Math.sin(a) * COIL_R, 0.15], [0.26, 0.12, 0.03], STEEL, a, 0, 0.9), 3));
      }
      // shaft
      faces.push(...tag(cylinder(0.14, -0.06, 0.3, 20, ALU, { spec: 1 }), 3));

      // gantry: post, beam, rotating rail, carriage, probe
      const p = s.probe;
      const RZ = 1.08;
      faces.push(...box([-1.62, 0, 0.3], [0.16, 0.16, 1.6], DARK, 0, 1, 0.6));
      faces.push(...box([-0.8, 0, RZ + 0.17], [1.8, 0.14, 0.1], DARK, 0, 1, 0.6));
      faces.push(...cylinder(0.12, RZ + 0.04, RZ + 0.12, 20, ALU, { layer: 1, spec: 1 }));
      faces.push(...box(rotZ([0.72, 0, RZ], p.th) as V3, [1.5, 0.1, 0.07], STEEL, p.th, 1, 0.9));
      const cx = p.r * Math.cos(p.th);
      const cy = p.r * Math.sin(p.th);
      faces.push(...box([cx, cy, RZ - 0.06], [0.16, 0.18, 0.12], ALU, p.th, 1, 0.9));
      const rodTop = RZ - 0.12;
      const rodLen = rodTop - p.z;
      faces.push(...box([cx, cy, p.z + rodLen / 2], [0.035, 0.035, rodLen], ALU, p.th, 1, 1));

      // ── camera ──────────────────────────────────────────
      const ca = Math.cos(s.az);
      const sa = Math.sin(s.az);
      const ce = Math.cos(s.el);
      const se = Math.sin(s.el);
      const scale = Math.min(w / 3.9, h / 2.95) * (compact ? 1.08 : 1);
      const cxs = w / 2;
      const cys = h * 0.53;
      const project = (q: V3) => {
        const x1 = q[0] * ca - q[1] * sa;
        const y1 = q[0] * sa + q[1] * ca;
        return {
          x: cxs + x1 * scale,
          y: cys - (y1 * se + q[2] * ce) * scale,
          d: -y1 * ce + q[2] * se, // larger = closer to camera
        };
      };
      const toCam = (n: V3): V3 => {
        const x1 = n[0] * ca - n[1] * sa;
        const y1 = n[0] * sa + n[1] * ca;
        // camera space: x right, y up, z toward viewer
        return [x1, y1 * se + n[2] * ce, -y1 * ce + n[2] * se];
      };
      const L: V3 = [-0.45, 0.62, 0.64]; // studio key light, camera space

      ctx.fillStyle = INK.bg;
      ctx.fillRect(0, 0, w, h);
      // floor shadow
      const sh = ctx.createRadialGradient(cxs, cys + 0.2 * scale, 0, cxs, cys + 0.2 * scale, 2.2 * scale);
      sh.addColorStop(0, 'rgba(255,255,255,0.05)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, w, h);

      const drawFaces = (layer: 0 | 1) => {
        const list = faces
          .filter((f) => f.layer === layer)
          .map((f) => {
            const nc = toCam(f.n);
            return { f, nc, pr: f.pts.map(project) };
          })
          .filter((o) => o.nc[2] > -0.02) // back-face cull
          .map((o) => ({ ...o, d: o.pr.reduce((a, b) => a + b.d, 0) / o.pr.length }))
          .sort((a, b) => (a.f.order ?? 9) - (b.f.order ?? 9) || a.d - b.d);
        for (const { f, nc, pr } of list) {
          const diff = Math.max(0, nc[0] * L[0] + nc[1] * L[1] + nc[2] * L[2]);
          // Blinn-Phong highlight (view = +z in camera space)
          const hx = L[0];
          const hy = L[1];
          const hz = L[2] + 1;
          const hl = Math.hypot(hx, hy, hz);
          const spec = Math.pow(Math.max(0, (nc[0] * hx + nc[1] * hy + nc[2] * hz) / hl), 40) * (f.spec ?? 0.5);
          const k = 0.22 + 0.85 * diff;
          const c = f.color.map((v) => Math.min(255, Math.round((v * k + spec * 0.9) * 255)));
          ctx.beginPath();
          pr.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.closePath();
          ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.fill();
          ctx.strokeStyle = f.edge ? `rgba(238,238,238,${f.edge * (0.4 + 0.6 * diff)})` : ctx.fillStyle;
          ctx.lineWidth = f.edge ? 0.8 : 0.6;
          ctx.stroke();
        }
      };

      drawFaces(0);

      // scan volume outline (68° sector at the lowest scan height)
      ctx.strokeStyle = 'rgba(191,195,199,0.28)';
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const zO = Z_LEVELS[Z_LEVELS.length - 1];
      for (let i = 0; i <= 24; i++) {
        const a = -SWEEP / 2 + (SWEEP * i) / 24;
        const q = project([R_MAX * Math.cos(a), R_MAX * Math.sin(a), zO]);
        i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
      }
      for (let i = 24; i >= 0; i--) {
        const a = -SWEEP / 2 + (SWEEP * i) / 24;
        const q = project([R_MIN * Math.cos(a), R_MIN * Math.sin(a), zO]);
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // field point cloud
      const pts = s.samples.map((q) => ({ ...project(q.p), v: q.v })).sort((a, b) => a.d - b.d);
      const ps = Math.max(1.8, scale * 0.017);
      for (const q of pts) {
        ctx.fillStyle = fieldColor(q.v);
        ctx.beginPath();
        ctx.arc(q.x, q.y, ps, 0, Math.PI * 2);
        ctx.fill();
      }

      drawFaces(1);

      // probe tip + sensing marker
      const tip = project([cx, cy, p.z]);
      ctx.fillStyle = INK.bright;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (s.running) {
        ctx.strokeStyle = 'rgba(238,238,238,0.5)';
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 7 + Math.sin(performance.now() / 120) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // ── labels + readouts ──────────────────────────────
      mono(ctx, 10);
      ctx.fillStyle = INK.text;
      if (!compact) {
        ctx.fillText('3-AXIS PROBE', tip.x + 12, tip.y + 4);
        const coil = project([1.25 * Math.cos(Math.PI * 0.85), 1.25 * Math.sin(Math.PI * 0.85), 0.2]);
        ctx.fillText('STATOR COILS', coil.x - 40, coil.y - 16);
        const rim = project([1.18 * Math.cos(-2.2), 1.18 * Math.sin(-2.2), -0.28]);
        ctx.fillText('ROTOR', rim.x - 54, rim.y + 4);
      }
      const lines = [
        `r  ${(p.r * 100).toFixed(1).padStart(5)} mm`,
        `θ  ${((p.th * 180) / Math.PI).toFixed(1).padStart(5)}°`,
        `z  ${((p.z - 0.2) * 10).toFixed(2).padStart(5)} mm`,
        `n  ${String(s.samples.length).padStart(3)} / ${raster.length}`,
      ];
      lines.forEach((l, i) => ctx.fillText(l, 14, 22 + i * 15));

      // color legend
      const lw = compact ? 90 : 130;
      const lx = w - lw - 14;
      const ly = h - 26;
      for (let i = 0; i < lw; i++) {
        ctx.fillStyle = fieldColor((i / (lw - 1)) * 2 - 1);
        ctx.fillRect(lx + i, ly, 1.2, 6);
      }
      ctx.fillStyle = INK.text;
      mono(ctx, 9);
      ctx.fillText('−Bz', lx, ly + 18);
      const t2 = '+Bz';
      ctx.fillText(t2, lx + lw - ctx.measureText(t2).width, ly + 18);
      if (!compact) ctx.fillText('SIMULATED FIELD', lx, ly - 8);
    },
    { active: inView },
  );

  const done = count >= raster.length;
  return (
    <div className={`scene scene--motor ${compact ? 'is-compact' : ''}`} ref={wrapRef}>
      <div className="scene__bar">
        <span className="label label--bright">Simulation · cylindrical field scan</span>
        <span className="label">Illustrative field values, not measurements</span>
      </div>
      <canvas
        ref={canvasRef}
        className="scene__canvas scene__canvas--drag"
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        role="img"
        aria-label="Rotatable 3D illustration of an axial-flux motor with twelve stator coils, a rotating rotor, and a gantry that moves a three-axis probe through a cylindrical scan, building a point cloud of simulated field values. Drag or use the arrow keys to rotate."
      />
      <div className="scene__controls">
        <button type="button" className="btn btn--sm" aria-pressed={autoRotate} onClick={() => setAutoRotate((v) => !v)}>
          Rotate model
        </button>
        {!running ? (
          <button type="button" className="btn btn--sm btn--solid" onClick={run}>
            {count > 0 && !done ? 'Resume scan' : 'Run scan'}
          </button>
        ) : (
          <button type="button" className="btn btn--sm" onClick={() => setRunning(false)}>
            Pause
          </button>
        )}
        <button type="button" className="btn btn--sm btn--ghost" onClick={reset}>
          Reset
        </button>
        <span className="scene__hint label">drag to orbit</span>
      </div>
      <div className="scene__progress" role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={raster.length} aria-valuenow={count}>
        <span style={{ transform: `scaleX(${count / raster.length})` }} />
      </div>
      <p className="scene__status" aria-live="polite">
        <span className="label label--bright">{done ? 'Scan complete' : running ? 'Scanning' : count ? 'Paused' : 'Ready'}</span>
        <span className="scene__msg">
          {count} of {raster.length} samples · 68° sweep · {Z_LEVELS.length} heights
        </span>
      </p>
    </div>
  );
}
