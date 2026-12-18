import { useId, useRef, useState } from 'react';
import { INK, mono, useCanvasLoop } from './useCanvasLoop';
import { useInView, useReducedMotion } from '../lib/hooks';

/**
 * Exoskeleton control response (simulated).
 *
 * Plant: the simplified gray-box structure from the research —
 *   PWM deadband (≈90 counts) → motor gain → motor lag →
 *   cable velocity integrates into elbow angle.
 *     u_eff = sign(u)·max(|u| − 90, 0)
 *     τ·ω̇ = K·u_eff − ω        θ̇ = ω
 * plus an 80 ms actuation delay and a little IMU noise. The delay is why
 * very high gains oscillate, as they would on the real hardware. Controller: PID on elbow angle with
 * PWM saturation at ±255 and an anti-windup clamp.
 * The numbers are illustrative, not identified values.
 */

const DEAD = 90;
const K_MOTOR = 1.15; // deg/s per effective PWM count (illustrative)
const TAU = 0.15; // s, motor + cable lag (illustrative)
const DELAY = 0.08; // s, sensing/actuation delay (illustrative)
const PERIOD = 7; // s per flexion cycle
const WINDOW = 14; // s shown on the plot

function reference(t: number) {
  // repeated flexion 10° → 90°: smooth ramps with holds (like the trials)
  const ph = (t % PERIOD) / PERIOD;
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
  let s: number;
  if (ph < 0.12) s = 0;
  else if (ph < 0.42) s = ease((ph - 0.12) / 0.3);
  else if (ph < 0.62) s = 1;
  else if (ph < 0.92) s = 1 - ease((ph - 0.62) / 0.3);
  else s = 0;
  return 10 + 80 * s;
}

interface Gains {
  kp: number;
  ki: number;
  kd: number;
}
// Chosen with an offline sweep of this same model (see README):
// low gain lags ~20°, tuned tracks within ~3°, aggressive oscillates.
const PRESETS: Record<string, Gains> = {
  Tuned: { kp: 20, ki: 2, kd: 0 },
  'Low gain': { kp: 4, ki: 0, kd: 0 },
  Aggressive: { kp: 45, ki: 15, kd: 0 },
};

export default function ControlResponseScene({ compact = false }: { compact?: boolean }) {
  const [wrapRef, inView] = useInView<HTMLDivElement>({ rootMargin: '100px' });
  const reduced = useReducedMotion();
  const [gains, setGains] = useState<Gains>(PRESETS.Tuned);
  const [mae, setMae] = useState<number | null>(null);
  const id = useId();

  const sim = useRef({
    t: 0,
    theta: 10,
    omega: 0,
    integ: 0,
    prevMeas: 10,
    hist: [] as { t: number; r: number; m: number }[],
    errAcc: 0,
    errN: 0,
    lastCycle: 0,
    delayBuf: new Float32Array(Math.round(DELAY / 0.001)),
    delayIdx: 0,
    gains: PRESETS.Tuned,
  });
  sim.current.gains = gains;

  const restart = (g: Gains) => {
    setGains(g);
    const s = sim.current;
    Object.assign(s, { t: 0, theta: 10, omega: 0, integ: 0, prevMeas: 10, hist: [], errAcc: 0, errN: 0, lastCycle: 0 });
    s.delayBuf.fill(0);
    setMae(null);
  };

  const canvasRef = useCanvasLoop(
    ({ ctx, w, h, dt }) => {
      const s = sim.current;
      const g = s.gains;
      // ── simulate at 1 kHz ─────────────────────────────────
      const steps = Math.round((reduced ? dt * 0.6 : dt) / 0.001);
      for (let k = 0; k < steps; k++) {
        const ts = 0.001;
        const r = reference(s.t);
        const meas = s.theta + (Math.random() - 0.5) * 0.5; // IMU noise
        const e = r - meas;
        // Derivative on a low-pass-filtered measurement (20 ms): avoids a
        // kick when the reference moves and keeps IMU noise out of D.
        const filt = s.prevMeas + (meas - s.prevMeas) * (ts / (0.02 + ts));
        const dMeas = (filt - s.prevMeas) / ts;
        s.prevMeas = filt;
        let u = g.kp * e + g.ki * s.integ - g.kd * dMeas;
        const sat = Math.max(-255, Math.min(255, u));
        // anti-windup: only integrate when not pushing further into saturation
        if (sat === u || Math.sign(e) !== Math.sign(u)) s.integ += e * ts;
        // ring buffer = pure time delay between command and motor
        const uDelayed = s.delayBuf[s.delayIdx];
        s.delayBuf[s.delayIdx] = sat;
        s.delayIdx = (s.delayIdx + 1) % s.delayBuf.length;
        u = uDelayed;
        const uEff = Math.sign(u) * Math.max(Math.abs(u) - DEAD, 0);
        s.omega += ((K_MOTOR * uEff - s.omega) / TAU) * ts;
        s.theta = Math.max(0, Math.min(135, s.theta + s.omega * ts)); // joint limits
        s.t += ts;
        if (k % 10 === 0) s.hist.push({ t: s.t, r, m: s.theta });
        s.errAcc += Math.abs(r - s.theta);
        s.errN++;
      }
      while (s.hist.length && s.hist[0].t < s.t - WINDOW) s.hist.shift();
      const cycle = Math.floor(s.t / PERIOD);
      if (cycle !== s.lastCycle) {
        s.lastCycle = cycle;
        setMae(s.errAcc / Math.max(1, s.errN));
        s.errAcc = 0;
        s.errN = 0;
      }

      // ── draw ─────────────────────────────────────────────
      ctx.fillStyle = INK.bg;
      ctx.fillRect(0, 0, w, h);
      const stacked = w < 560;
      const armW = stacked ? w : Math.min(w * 0.34, 300);
      const armH = stacked ? Math.min(220, h * 0.42) : h;
      const plotX = stacked ? 14 : armW + 8;
      const plotY = stacked ? armH + 4 : 14;
      const plotW = w - plotX - 14;
      const plotH = h - plotY - 14;

      // arm drawing: shoulder at top, upper arm vertical, forearm rotates
      const sx = armW * 0.42;
      const sy = armH * 0.14;
      const L1 = armH * 0.36;
      const L2 = Math.min(armH * 0.34, (stacked ? armW : armW - sx) * 0.82);
      const ex = sx;
      const ey = sy + L1;
      const flex = (s.theta * Math.PI) / 180;
      // forearm hangs straight down at 0°, swings forward (right) with flexion
      const fx = ex + Math.sin(flex) * L2;
      const fy = ey + Math.cos(flex) * L2;

      // back-mounted motor box + cable
      const bx = sx - armW * 0.3;
      const by = sy - 4;
      ctx.strokeStyle = INK.dim;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 18, by, 26, 46);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(bx - 5, by + 9 + i * 14, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(238,238,238,0.55)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(bx, by + 10);
      ctx.quadraticCurveTo(sx + 10, sy + 6, ex + 9, ey - L1 * 0.25);
      ctx.lineTo(ex + 9, ey - 4);
      const cuffX = ex + Math.sin(flex) * L2 * 0.55;
      const cuffY = ey + Math.cos(flex) * L2 * 0.55;
      ctx.lineTo(cuffX + Math.cos(flex) * 7, cuffY - Math.sin(flex) * 7);
      ctx.stroke();
      ctx.setLineDash([]);

      // limbs
      const limb = (x1: number, y1: number, x2: number, y2: number, wdt: number) => {
        ctx.strokeStyle = '#2a2a2a';
        ctx.lineCap = 'round';
        ctx.lineWidth = wdt;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = INK.line;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };
      limb(sx, sy, ex, ey, 16);
      limb(ex, ey, fx, fy, 13);
      // cuffs
      ctx.strokeStyle = INK.bright;
      ctx.lineWidth = 2;
      [[sx, sy + L1 * 0.45, 0], [cuffX, cuffY, flex]].forEach(([x, y, a]) => {
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 11, y + Math.sin(a) * 11);
        ctx.lineTo(x + Math.cos(a) * 11, y - Math.sin(a) * 11);
        ctx.stroke();
      });
      // joint + angle arc
      ctx.fillStyle = INK.bg;
      ctx.strokeStyle = INK.bright;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(238,238,238,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, ey, 30, Math.PI / 2 - flex, Math.PI / 2);
      ctx.stroke();
      // reference ghost forearm
      const rf = (reference(s.t) * Math.PI) / 180;
      ctx.strokeStyle = 'rgba(191,195,199,0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.sin(rf) * L2, ey + Math.cos(rf) * L2);
      ctx.stroke();
      ctx.setLineDash([]);
      mono(ctx, 10);
      ctx.fillStyle = INK.bright;
      ctx.fillText(`θ ${s.theta.toFixed(1)}°`, ex + 36, ey + 22);
      if (!compact) {
        ctx.fillStyle = INK.text;
        ctx.fillText('MOTOR BOX', bx - 18, by + 62);
        ctx.fillText('CABLE', sx + 16, sy + 22);
        ctx.fillText('IMU', cuffX + 14, cuffY + 4);
      }

      // ── plot ─────────────────────────────────────────────
      const errH = Math.max(38, plotH * 0.22);
      const mainH = plotH - errH - 16;
      const t0 = s.t - WINDOW;
      const PX = (t: number) => plotX + ((t - t0) / WINDOW) * plotW;
      const PY = (deg: number) => plotY + mainH - (deg / 110) * mainH;
      // axes + gridlines
      ctx.strokeStyle = INK.grid;
      ctx.lineWidth = 1;
      [0, 30, 60, 90].forEach((d) => {
        ctx.beginPath();
        ctx.moveTo(plotX, Math.round(PY(d)) + 0.5);
        ctx.lineTo(plotX + plotW, Math.round(PY(d)) + 0.5);
        ctx.stroke();
        ctx.fillStyle = INK.text;
        mono(ctx, 9);
        ctx.fillText(`${d}°`, plotX + 2, PY(d) - 3);
      });
      const path = (key: 'r' | 'm', style: string, width: number, dash: number[] = []) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        s.hist.forEach((q, i) => (i ? ctx.lineTo(PX(q.t), PY(q[key])) : ctx.moveTo(PX(q.t), PY(q[key]))));
        ctx.stroke();
        ctx.setLineDash([]);
      };
      path('r', 'rgba(191,195,199,0.7)', 1.2, [5, 4]);
      path('m', INK.bright, 1.8);

      // error strip
      const ey0 = plotY + mainH + 16;
      const EY = (e: number) => ey0 + errH / 2 - (Math.max(-20, Math.min(20, e)) / 20) * (errH / 2);
      ctx.strokeStyle = INK.grid;
      ctx.beginPath();
      ctx.moveTo(plotX, EY(0));
      ctx.lineTo(plotX + plotW, EY(0));
      ctx.stroke();
      ctx.fillStyle = 'rgba(191,195,199,0.25)';
      ctx.beginPath();
      ctx.moveTo(PX(s.hist[0]?.t ?? s.t), EY(0));
      s.hist.forEach((q) => ctx.lineTo(PX(q.t), EY(q.r - q.m)));
      ctx.lineTo(PX(s.hist[s.hist.length - 1]?.t ?? s.t), EY(0));
      ctx.closePath();
      ctx.fill();
      mono(ctx, 9);
      ctx.fillStyle = INK.text;
      ctx.fillText('TRACKING ERROR  ±20°', plotX + 2, ey0 + 9);

      // legend
      mono(ctx, 9.5);
      const lgX = plotX + plotW - 210;
      ctx.strokeStyle = 'rgba(191,195,199,0.7)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(lgX, plotY + 6);
      ctx.lineTo(lgX + 22, plotY + 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = INK.text;
      ctx.fillText('REFERENCE', lgX + 28, plotY + 9);
      ctx.strokeStyle = INK.bright;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lgX + 112, plotY + 6);
      ctx.lineTo(lgX + 134, plotY + 6);
      ctx.stroke();
      ctx.fillText('MEASURED', lgX + 140, plotY + 9);
    },
    { active: inView },
  );

  const slider = (key: keyof Gains, label: string, max: number, stepv: number) => (
    <label className="gain" htmlFor={`${id}-${key}`}>
      <span className="gain__name">{label}</span>
      <input
        id={`${id}-${key}`}
        type="range"
        min={0}
        max={max}
        step={stepv}
        value={gains[key]}
        onChange={(e) => setGains((g) => ({ ...g, [key]: Number(e.target.value) }))}
      />
      <output className="gain__val">{gains[key].toFixed(key === 'kd' ? 2 : 1)}</output>
    </label>
  );

  return (
    <div className={`scene scene--control ${compact ? 'is-compact' : ''}`} ref={wrapRef}>
      <div className="scene__bar">
        <span className="label label--bright">Simulation · elbow PID response</span>
        <span className="label">Simplified model, not experimental data</span>
      </div>
      <canvas
        ref={canvasRef}
        className="scene__canvas"
        role="img"
        aria-label="Simulated cable-driven elbow joint following a repeated flexion profile from 10 to 90 degrees, with a plot of reference angle, measured angle and tracking error. Adjust the controller gains with the sliders below."
      />
      <div className="scene__controls scene__controls--gains">
        {slider('kp', 'Kp', 60, 0.5)}
        {slider('ki', 'Ki', 20, 0.5)}
        {slider('kd', 'Kd', 1.5, 0.05)}
      </div>
      <div className="scene__controls">
        {Object.entries(PRESETS).map(([name, g]) => (
          <button
            key={name}
            type="button"
            className="btn btn--sm"
            aria-pressed={g.kp === gains.kp && g.ki === gains.ki && g.kd === gains.kd}
            onClick={() => restart(g)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="scene__status" aria-live="polite">
        <span className="label label--bright">Simulated MAE (last cycle)</span>
        <span className="scene__msg">{mae === null ? 'measuring…' : `${mae.toFixed(2)}°`}</span>
      </p>
    </div>
  );
}
