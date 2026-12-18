import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { asset, useInView, useReducedMotion } from '../lib/hooks';

/**
 * Torev field-mapping system, rendered from the real SolidWorks assembly.
 *
 * public/models/torev-system.glb is made by tools/stl_to_glb.py from the
 * STL export. Its meshes are named "<group>|<material>":
 *   fixed     base, coil, motor supports, electronics housing
 *   arm       rail, lead-screw plate, rollers: rotates about the NEMA 23 axis
 *   carriage  carriage + Z actuator: slides along the rail
 *   probe     teslameter + clamp: moves up/down (micrometer Z)
 *
 * "Run scan" drives those groups through a cylindrical raster like the
 * real system and drops a point at the probe tip after each move. The
 * positions come from the CAD geometry; the FIELD VALUES ARE SIMULATED.
 *
 * Small self-contained WebGL2 renderer (no three.js): flat-shaded CAD
 * faces (normals from screen-space derivatives), studio lighting,
 * depth-tested point cloud. Falls back to the drawn scene without WebGL2.
 */

const FallbackScene = lazy(() => import('./MotorScanScene'));

// ── geometry measured from the assembly (mm, Y up) ─────────────
const PIVOT = [237.5, 224.5] as const; // NEMA 23 / gearbox axis (x, z)
const RAIL_DIR = [0.9549, 0.2969] as const; // rail direction at the exported pose
const RAIL_ANGLE0 = 17.27; // ° rail angle at the exported pose
const TIP0 = [448.2, 90.76, 317.9] as const; // teslameter tip
const TIP_S0 = 221; // tip distance along the rail at the exported pose
const CORE_TOP = 87.8; // top of the rotor core (z = 0 for the readout)
const COIL = { x: 381.2, y: 60, z: 243.3, a: 42 }; // for the simulated field

// ── travel limits, from the limit switches in the assembly ─────
// Tangential: the proximity switches on the L and R mounts of the curved
// support sit at −41.0° and +37.2° around the pivot; the arm stops ~5°
// before tripping either one, which gives the real 68° sweep.
const TH_MIN = -35.9;
const TH_MAX = 32.1;
// Radial: the switch near the pivot and the green switch at the rail end
// bound the carriage to ≈45–258 mm along the rail (carriage centre), i.e.
// the probe tip to 38–251 mm.
const S_LIM_MIN = 38;
const S_LIM_MAX = 251;

// scan raster: full sweep between the tangential switches
const SWEEP = TH_MAX - TH_MIN;
const TH_STEPS = 13;
const S_STEPS = 10;
const S_MIN = 85;
const S_MAX = 215;
const Z_LEVELS = [10, 5, 0]; // mm of extra probe lift; tip at 3, 8, 13 mm above the core
const PARK = { th: 0, s: 0, y: 22 };

type Pose = { th: number; s: number; y: number }; // deltas from the exported pose
function buildRaster(): Pose[] {
  const out: Pose[] = [];
  Z_LEVELS.forEach((y) => {
    for (let i = 0; i < TH_STEPS; i++) {
      const ang = TH_MIN + (SWEEP * i) / (TH_STEPS - 1);
      for (let j = 0; j < S_STEPS; j++) {
        const jj = i % 2 ? S_STEPS - 1 - j : j; // serpentine
        const s = S_MIN + ((S_MAX - S_MIN) * jj) / (S_STEPS - 1);
        out.push({ th: ang - RAIL_ANGLE0, s: s - TIP_S0, y });
      }
    }
  });
  return out;
}

// ── tiny matrix helpers (column-major 4×4) ──────────────────────
type M4 = Float32Array;
const ident = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
function translate(x: number, y: number, z: number): M4 {
  const m = ident();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
/** Rotation about the vertical axis that turns +x toward +z (the rail's sense). */
function rotY(deg: number): M4 {
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const m = ident();
  m[0] = c;
  m[2] = s;
  m[8] = -s;
  m[10] = c;
  return m;
}
function perspective(fovy: number, aspect: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fovy / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
function lookAt(eye: number[], tgt: number[]): M4 {
  const z = norm([eye[0] - tgt[0], eye[1] - tgt[1], eye[2] - tgt[2]]);
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: number[]) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const apply = (m: M4, p: readonly number[]) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15],
];

/** Group transforms for a pose: arm rotates about the pivot, carriage slides, probe lifts. */
function groupMatrices(p: Pose) {
  const arm = mul(translate(PIVOT[0], 0, PIVOT[1]), mul(rotY(p.th), translate(-PIVOT[0], 0, -PIVOT[1])));
  const carriage = mul(arm, translate(RAIL_DIR[0] * p.s, 0, RAIL_DIR[1] * p.s));
  const probe = mul(carriage, translate(0, p.y, 0));
  return { fixed: ident(), arm, carriage, probe };
}

// ── simulated field: a softened magnetic dipole at the coil ─────
function fieldBz(x: number, y: number, z: number) {
  const dx = x - COIL.x;
  const dz = z - COIL.z;
  const dy = y - COIL.y;
  const r2 = dx * dx + dz * dz + dy * dy + COIL.a * COIL.a * 0.35;
  return (2 * dy * dy - dx * dx - dz * dz) / Math.pow(r2, 2.5);
}
function fieldColor(v: number): [number, number, number] {
  const t = Math.max(-1, Math.min(1, v));
  const mid = [0.47, 0.48, 0.49];
  const e = t > 0 ? [1.0, 0.56, 0.28] : [0.36, 0.64, 0.95];
  const k = Math.abs(t) ** 0.6;
  return [mid[0] + (e[0] - mid[0]) * k, mid[1] + (e[1] - mid[1]) * k, mid[2] + (e[2] - mid[2]) * k];
}

// ── materials ───────────────────────────────────────────────────
const MATERIALS: Record<string, { color: [number, number, number]; spec: number; alpha?: number }> = {
  metal: { color: [0.62, 0.635, 0.66], spec: 0.9 },
  print: { color: [0.13, 0.135, 0.14], spec: 0.25 },
  acrylic: { color: [0.75, 0.82, 0.88], spec: 1.0, alpha: 0.28 },
  copper: { color: [0.78, 0.5, 0.34], spec: 0.85 }, // the coil under test
  coil: { color: [0.36, 0.27, 0.21], spec: 0.6 }, // coil fixture, muted
  pcb: { color: [0.1, 0.3, 0.18], spec: 0.3 },
  sensor: { color: [0.22, 0.36, 0.62], spec: 0.5 },
  probe: { color: [0.32, 0.33, 0.35], spec: 0.6 },
};

const VS = `#version 300 es
in vec3 aPos;
uniform mat4 uModel, uViewProj;
out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  gl_Position = uViewProj * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform vec3 uColor, uEye;
uniform float uSpec, uAlpha;
out vec4 o;
void main() {
  // Flat face normal from screen-space derivatives: crisp CAD facets,
  // and the GLB doesn't need to store normals.
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 V = normalize(uEye - vWorld);
  if (dot(n, V) < 0.0) n = -n;
  vec3 key = normalize(vec3(-0.45, 0.85, 0.35));
  vec3 fill = normalize(vec3(0.6, 0.35, -0.5));
  float d = max(dot(n, key), 0.0) * 0.85 + max(dot(n, fill), 0.0) * 0.3 + 0.22 * (0.5 + 0.5 * n.y);
  float s = pow(max(dot(reflect(-key, n), V), 0.0), 40.0) * uSpec;
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.25 * uSpec;
  vec3 c = uColor * d + vec3(1.0, 0.97, 0.92) * (s * 0.9 + rim);
  o = vec4(c / (1.0 + c * 0.25), uAlpha);
}`;
const PVS = `#version 300 es
in vec3 aPos; in vec3 aCol;
uniform mat4 uViewProj; uniform float uSize;
out vec3 vCol;
void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);
  gl_PointSize = uSize / gl_Position.w;
  vCol = aCol;
}`;
const PFS = `#version 300 es
precision highp float;
in vec3 vCol; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  o = vec4(vCol * (1.05 - 0.35 * r), 1.0);
}`;

interface MeshGL {
  group: string;
  mat: string;
  vao: WebGLVertexArrayObject;
  count: number;
}

async function loadGLB(url: string, onProgress: (f: number) => void) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`model ${res.status}`);
  const total = Number(res.headers.get('Content-Length')) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(total ? got / total : Math.min(0.95, got / 1.8e6));
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    buf.set(c, o);
    o += c.length;
  }
  const dv = new DataView(buf.buffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + jsonLen)));
  const binStart = 20 + jsonLen + 8;
  return { json, bin: buf.buffer.slice(binStart) as ArrayBuffer };
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [t, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.bindAttribLocation(p, 1, 'aCol');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

const LABELS = [
  { text: 'Teslameter probe', group: 'probe', p: [448, 150, 318] },
  { text: 'Coil under test', group: 'fixed', p: [381, 70, 175] },
  { text: 'NEMA 23 + 50:1 gearbox', group: 'fixed', p: [237, 40, 196] },
] as const;

export default function CadScanScene({ compact = false }: { compact?: boolean }) {
  const [wrapRef, inView] = useInView<HTMLDivElement>({ rootMargin: '150px' });
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback'>('idle');
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [autoRotate, setAutoRotate] = useState(!reduced);
  const [readout, setReadout] = useState({ n: 0, th: RAIL_ANGLE0, s: TIP_S0, z: TIP0[1] + PARK.y - CORE_TOP });
  const raster = useRef(buildRaster()).current;

  const st = useRef({
    yaw: -2.25,
    baseYaw: -2.25, // open front side of the machine (the curved support is behind)
    t: 0,
    pitch: 0.62,
    dist: 1,
    pose: { ...PARK } as Pose,
    idx: 0,
    dwell: 0,
    points: [] as number[], // xyz rgb interleaved
    running: false,
    auto: !reduced,
    drag: null as null | { x: number; y: number; yaw: number; pitch: number },
    dirtyPoints: true,
  });
  st.current.running = running;
  st.current.auto = autoRotate;
  useEffect(() => setAutoRotate(!reduced), [reduced]);

  // Set up WebGL once, the first time the scene comes into view. After
  // that the loop only PAUSES while off screen (it used to be torn down
  // and never restarted, which froze the model after scrolling away).
  const inViewRef = useRef(inView);
  inViewRef.current = inView;
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (inView) setArmed(true);
  }, [inView]);

  useEffect(() => {
    if (!armed) return;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!canvas || !gl) {
      setStatus('fallback');
      return;
    }
    let disposed = false;
    let raf = 0;
    setStatus('loading');

    (async () => {
      let model;
      try {
        model = await loadGLB(asset('models/torev-system.glb'), (f) => !disposed && setProgress(f));
      } catch (e) {
        console.warn('Torev model failed to load, using drawn scene:', e);
        if (!disposed) setStatus('fallback');
        return;
      }
      if (disposed) return;
      const prog = compile(gl, VS, FS);
      const pprog = compile(gl, PVS, PFS);
      const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);

      // upload meshes
      const { json, bin } = model;
      const meshes: MeshGL[] = json.meshes.map((m: { name: string; primitives: { attributes: { POSITION: number }; indices: number }[] }) => {
        const [group, mat] = m.name.split('|');
        const prim = m.primitives[0];
        const pa = json.accessors[prim.attributes.POSITION];
        const ia = json.accessors[prim.indices];
        const pv = json.bufferViews[pa.bufferView];
        const iv = json.bufferViews[ia.bufferView];
        const vao = gl.createVertexArray()!;
        gl.bindVertexArray(vao);
        const vb = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bin, pv.byteOffset, pa.count * 3), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const ib = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(bin, iv.byteOffset, ia.count), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return { group, mat, vao, count: ia.count };
      });
      // transparent acrylic last
      meshes.sort((a, b) => Number(a.mat === 'acrylic') - Number(b.mat === 'acrylic'));

      // model bounds → orbit target & distance
      let mn = [Infinity, Infinity, Infinity];
      let mx = [-Infinity, -Infinity, -Infinity];
      json.accessors.forEach((a: { min?: number[]; max?: number[] }) => {
        if (a.min && a.max) {
          mn = mn.map((v, i) => Math.min(v, a.min![i]));
          mx = mx.map((v, i) => Math.max(v, a.max![i]));
        }
      });
      const target = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2 - 20, (mn[2] + mx[2]) / 2];
      const radius = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2;

      const pvao = gl.createVertexArray()!;
      const pbuf = gl.createBuffer();
      gl.bindVertexArray(pvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);

      // field normalization: 92nd percentile over the raster
      const vals = raster
        .map((q) => {
          const m = groupMatrices(q).probe;
          const t = apply(m, TIP0);
          return Math.abs(fieldBz(t[0], t[1], t[2]));
        })
        .sort((a, b) => a - b);
      const bScale = vals[Math.floor(vals.length * 0.92)] || 1;

      setStatus('ready');
      let last = performance.now();
      let lastReadout = 0;

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (document.hidden || !inViewRef.current) {
          last = now;
          return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const s = st.current;

        // ── motion ──────────────────────────────────────────
        // Auto-rotate = slow sway across the open front; a full turn would
        // hide the coil behind the curved support.
        if (s.auto && !s.drag) {
          s.t += dt;
          s.yaw += (s.baseYaw + 0.5 * Math.sin(s.t * 0.22) - s.yaw) * Math.min(1, dt * 1.5);
        }
        if (s.running && s.idx < raster.length) {
          const tgt = raster[s.idx];
          const p = s.pose;
          const mv = (cur: number, to: number, v: number) => {
            const d = to - cur;
            const step = v * dt * (compact ? 1.6 : 1);
            return Math.abs(d) <= step ? to : cur + Math.sign(d) * step;
          };
          const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
          // every axis stays inside its limit switches
          p.th = clamp(mv(p.th, tgt.th, 40), TH_MIN - RAIL_ANGLE0, TH_MAX - RAIL_ANGLE0); // °/s
          p.s = clamp(mv(p.s, tgt.s, 260), S_LIM_MIN - TIP_S0, S_LIM_MAX - TIP_S0); // mm/s
          p.y = mv(p.y, tgt.y, 30); // mm/s
          if (p.th === tgt.th && p.s === tgt.s && p.y === tgt.y) {
            s.dwell += dt;
            if (s.dwell > 0.01) {
              s.dwell = 0;
              const t = apply(groupMatrices(p).probe, TIP0);
              const c = fieldColor(fieldBz(t[0], t[1], t[2]) / bScale);
              s.points.push(t[0], t[1] - 1.5, t[2], c[0], c[1], c[2]);
              s.dirtyPoints = true;
              s.idx++;
              if (s.idx >= raster.length) setRunning(false);
            }
          }
        }

        // ── camera ──────────────────────────────────────────
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        const aspect = w / Math.max(1, h);
        const fov = (32 * Math.PI) / 180;
        const fit = radius / Math.sin(fov / 2) / Math.min(1, aspect * 0.85);
        const d = fit * 0.82 * s.dist;
        const eye = [
          target[0] + Math.cos(s.pitch) * Math.cos(s.yaw) * d,
          target[1] + Math.sin(s.pitch) * d,
          target[2] + Math.cos(s.pitch) * Math.sin(s.yaw) * d,
        ];
        const viewProj = mul(perspective(fov, aspect, d * 0.05, d * 4), lookAt(eye, target));

        gl.clearColor(0, 0, 0, 0); // transparent: the rounded panel shows behind the model
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);

        const mats = groupMatrices(s.pose);
        gl.useProgram(prog);
        gl.uniformMatrix4fv(U(prog, 'uViewProj'), false, viewProj);
        gl.uniform3fv(U(prog, 'uEye'), eye);
        for (const m of meshes) {
          const mat = MATERIALS[m.mat] ?? MATERIALS.print;
          const transparent = mat.alpha !== undefined;
          if (transparent) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
          }
          gl.uniformMatrix4fv(U(prog, 'uModel'), false, mats[m.group as keyof typeof mats] ?? mats.fixed);
          gl.uniform3fv(U(prog, 'uColor'), mat.color);
          gl.uniform1f(U(prog, 'uSpec'), mat.spec);
          gl.uniform1f(U(prog, 'uAlpha'), mat.alpha ?? 1);
          gl.bindVertexArray(m.vao);
          gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
          if (transparent) {
            gl.disable(gl.BLEND);
            gl.depthMask(true);
          }
        }

        // point cloud (depth-tested against the model)
        if (s.points.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
          if (s.dirtyPoints) {
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.points), gl.DYNAMIC_DRAW);
            s.dirtyPoints = false;
          }
          gl.useProgram(pprog);
          gl.uniformMatrix4fv(U(pprog, 'uViewProj'), false, viewProj);
          // point diameter ≈ 5 mm in the model, converted to pixels at its depth
          gl.uniform1f(U(pprog, 'uSize'), (5 * canvas.height) / (2 * Math.tan(fov / 2)));
          gl.bindVertexArray(pvao);
          gl.drawArrays(gl.POINTS, 0, s.points.length / 6);
        }
        gl.bindVertexArray(null);

        // ── HTML labels follow their parts ───────────────────
        LABELS.forEach((l, i) => {
          const el = labelRefs.current[i];
          if (!el) return;
          const wp = apply(mats[l.group as keyof typeof mats], l.p);
          const c = apply(viewProj, wp);
          const x = (c[0] / c[3] * 0.5 + 0.5) * w;
          const y = (1 - (c[1] / c[3] * 0.5 + 0.5)) * h;
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });

        // readouts ~8×/s (React state)
        if (now - lastReadout > 120) {
          lastReadout = now;
          const tip = apply(mats.probe, TIP0);
          setReadout({
            n: s.idx,
            th: RAIL_ANGLE0 + s.pose.th,
            s: TIP_S0 + s.pose.s,
            z: tip[1] - CORE_TOP,
          });
        }
      };
      raf = requestAnimationFrame(frame);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed]);

  // controls
  const run = () => {
    const s = st.current;
    if (s.idx >= raster.length) {
      s.points = [];
      s.idx = 0;
      s.dirtyPoints = true;
    }
    setRunning(true);
  };
  const reset = () => {
    const s = st.current;
    s.points = [];
    s.idx = 0;
    s.pose = { ...PARK };
    s.dirtyPoints = true;
    setRunning(false);
  };
  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    st.current.drag = { x: e.clientX, y: e.clientY, yaw: st.current.yaw, pitch: st.current.pitch };
  };
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const d = st.current.drag;
    if (!d) return;
    st.current.yaw = d.yaw + (e.clientX - d.x) * 0.008;
    st.current.pitch = Math.max(0.08, Math.min(1.35, d.pitch + (e.clientY - d.y) * 0.006));
  };
  const onUp = () => {
    if (st.current.drag) st.current.baseYaw = st.current.yaw; // sway around where the user left it
    st.current.drag = null;
  };
  const onKey = (e: RKeyboardEvent) => {
    const s = st.current;
    if (e.key === 'ArrowLeft') s.yaw -= 0.12;
    else if (e.key === 'ArrowRight') s.yaw += 0.12;
    else if (e.key === 'ArrowUp') s.pitch = Math.min(1.35, s.pitch + 0.08);
    else if (e.key === 'ArrowDown') s.pitch = Math.max(0.08, s.pitch - 0.08);
    else if (e.key === '+' || e.key === '=') s.dist = Math.max(0.45, s.dist * 0.9);
    else if (e.key === '-') s.dist = Math.min(1.6, s.dist * 1.1);
    else return;
    e.preventDefault();
  };
  const zoom = (k: number) => {
    st.current.dist = Math.max(0.45, Math.min(1.6, st.current.dist * k));
  };

  if (status === 'fallback') {
    return (
      <Suspense fallback={null}>
        <FallbackScene compact={compact} />
      </Suspense>
    );
  }

  const done = readout.n >= raster.length;
  return (
    <div className={`scene scene--motor scene--cad ${compact ? 'is-compact' : ''}`} ref={wrapRef}>
      <div className="scene__bar">
        <span className="label label--bright">CAD model · field mapping system</span>
        <span className="label">Motion from the real assembly · field values simulated</span>
      </div>
      <div className="cad__stage">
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
          aria-label="3D model of the Torev magnetic field mapping system from the SolidWorks assembly: a rail driven by a NEMA 23 gearmotor swings over a motor coil, a carriage slides along it, and a teslameter probe moves down toward the coil. Run scan animates a 68 degree cylindrical scan and builds a point cloud of simulated field values. Drag or use arrow keys to rotate, plus and minus to zoom."
        />
        {!compact && status === 'ready' && (
          <div className="cad__labels" aria-hidden="true">
            {LABELS.map((l, i) => (
              <span
                key={l.text}
                ref={(el) => {
                  labelRefs.current[i] = el;
                }}
                className="cad__label label"
              >
                {l.text}
              </span>
            ))}
          </div>
        )}
        {status !== 'ready' && (
          <div className="cad__loading">
            <span className="label">Loading CAD model… {Math.round(progress * 100)}%</span>
            <span className="cad__bar">
              <span style={{ transform: `scaleX(${progress})` }} />
            </span>
          </div>
        )}
        <div className="cad__readout label" aria-hidden="true">
          <span>θ {readout.th.toFixed(1)}°</span>
          <span>r {readout.s.toFixed(0)} mm</span>
          <span>z {readout.z.toFixed(1)} mm</span>
        </div>
      </div>
      <div className="scene__controls">
        <button type="button" className="btn btn--sm" aria-pressed={autoRotate} onClick={() => setAutoRotate((v) => !v)}>
          Rotate model
        </button>
        {!running ? (
          <button type="button" className="btn btn--sm" onClick={run} disabled={status !== 'ready'}>
            {readout.n > 0 && !done ? 'Resume scan' : 'Run scan'}
          </button>
        ) : (
          <button type="button" className="btn btn--sm" onClick={() => setRunning(false)}>
            Pause
          </button>
        )}
        <button type="button" className="btn btn--sm" onClick={reset}>
          Reset
        </button>
        <button type="button" className="btn btn--sm" onClick={() => zoom(0.85)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className="btn btn--sm" onClick={() => zoom(1.15)} aria-label="Zoom out">
          −
        </button>
        <span className="scene__hint label">drag to orbit</span>
      </div>
      <div className="scene__progress" role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={raster.length} aria-valuenow={readout.n}>
        <span style={{ transform: `scaleX(${readout.n / raster.length})` }} />
      </div>
      <p className="scene__status" aria-live="polite">
        <span className="label label--bright">{done ? 'Scan complete' : running ? 'Scanning' : readout.n ? 'Paused' : 'Ready'}</span>
        <span className="scene__msg">
          {readout.n} of {raster.length} samples · {SWEEP.toFixed(0)}° sweep between the limit switches · probe at 3, 8, 13 mm above the core
        </span>
      </p>
    </div>
  );
}
