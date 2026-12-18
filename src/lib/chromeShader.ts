// ─────────────────────────────────────────────────────────────
// Background shader (WebGL2, GLSL ES 3.00)
//
// One slowly folding surface, three ways to draw it (uStyle):
//   0 = liquid metal  – glossy black chrome with cream highlights and
//                       copper/orange glints on the sharp edges
//   1 = halftone      – the same folds printed as a dot screen
//                       (white dots on deep navy)
//   2 = line field    – fine silver lines bending over the folds
//   3 = fluted glass  – soft steel-blue metal seen through vertical
//                       ribbed glass; each rib refracts what is behind it
//
// Mouse (all styles): the cursor acts like a light held behind the
// surface. Where it points, the liquid bends toward it, brightens, and is
// dragged along with the cursor's motion, then flows back when it stops.
// JS sends a smoothed position, velocity and presence (uPtr, uPtrVel).
// ─────────────────────────────────────────────────────────────

export const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = /* glsl */ `#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2  uRes;       // canvas size in pixels
uniform float uTime;      // seconds (slowed down in JS)
uniform vec2  uMouse;     // -1..1, smoothed in JS
uniform float uScroll;    // 0 at top of page .. 1 at bottom
uniform float uBright;    // 0..1, extra light around the contact heading
uniform float uDensity;   // lines / dot rows across the short side
uniform float uOctaves;   // 2 on low-power devices, 3 on desktop
uniform int   uStyle;     // 0 liquid, 1 halftone, 2 lines, 3 fluted glass
uniform vec4  uPtr;       // xy cursor (canvas px, smoothed), z presence 0..1, w radius px
uniform vec3  uPtrVel;    // xy smoothed cursor velocity (canvas px/s), z strength
uniform vec3  uGlass;     // x glassDistortion, y reflectionIntensity, z flute width px
uniform float uLoop;      // real seconds modulo 5 (glass style loops every 5 s)

// ── gradient noise (cheap hash, no sin) ───────────────────────
vec2 hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return -1.0 + 2.0 * fract((q.xx + q.yz) * q.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(hash2(i + vec2(0, 0)), f - vec2(0, 0)),
                 dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)),
                 dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.55;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    if (float(i) >= uOctaves) break;
    s += a * noise(p);
    p = r * p * 2.03;
    a *= 0.38;
  }
  return s;
}

// ── 1. the folded surface ─────────────────────────────────────
// Domain warping (noise feeding the coordinates of more noise) turns
// round blobs into long draped folds, like poured metal or silk.
float height(vec2 p) {
  float t = uTime;
  p *= 0.78;
  p += vec2(0.0, uScroll * 1.2);               // scrolling slides the folds
  vec2 q = vec2(fbm(p * 0.8 + vec2(0.0, t * 0.035)),
                fbm(p * 0.8 + vec2(5.2, 1.3) - t * 0.028));
  return fbm(p + 1.8 * q + uMouse * 0.05);
}

// Fake studio: a dark room with two big soft boxes and a warm
// bounce light low on one side. Metal "sees" this through reflection.
vec3 studio(vec3 R) {
  vec3 c = vec3(0.0);
  // narrow strips reflect as thin, sharp highlights on curved metal
  // soft-edged strips: broad glossy sheens with a bright core
  float key  = smoothstep(0.2, 0.0, abs(R.y - 0.4)) * smoothstep(-0.9, 0.3, R.x);    // overhead strip
  float side = smoothstep(0.16, 0.0, abs(R.x - 0.45)) * smoothstep(-0.5, 0.5, R.y);  // right strip
  float warm = smoothstep(0.35, 0.0, abs(R.x + 0.45)) * smoothstep(0.3, -0.5, R.y);  // low warm bounce
  key += 0.3 * smoothstep(0.55, 0.95, R.y);                                          // soft fill above
  c += vec3(1.0, 0.95, 0.88) * key * 1.25;
  c += vec3(0.95, 0.88, 0.80) * side * 0.9;
  c += vec3(0.95, 0.42, 0.12) * warm * 0.9;
  return c;
}

// ── glass style, layer 1: the moving liquid light field ───────
// Low-frequency sine waves in several directions, each coordinate warped
// by the others (domain warping), so bright regions bend, merge and split.
// Every term uses an integer multiple of t, so the whole field repeats
// exactly every 5 s with no visible reset. p is in short-side units.
float lightField(vec2 p, float t) {
  vec2 q = p;
  q += 0.30 * vec2(sin(1.7 * q.y + t + 0.6), sin(1.5 * q.x - t + 2.1));
  q += 0.20 * vec2(sin(2.3 * q.y - t + 1.7), sin(2.1 * q.x + t + 0.4));
  float a = sin(3.0 * q.x + 1.3 * q.y + t);
  float b = sin(-1.5 * q.x + 3.2 * q.y - t + 1.1);
  float c = sin(2.4 * q.x - 2.5 * q.y + t + 2.3);
  float d = sin(2.8 * (0.6 * q.x + 0.8 * q.y) - 2.0 * t + 0.7);
  // a finer, slower-drifting pair breaks up the symmetry so the shapes
  // never look like a regular grid of blobs
  float e = sin(4.6 * q.x + 2.1 * q.y + t + 4.1) * sin(3.7 * q.y - 1.2 * q.x - t + 0.3);
  return (a + b + 0.85 * c + 0.3 * d + 0.9 * e) / 3.5;          // about -1..1
}
// Reference palette, dark to light (#010507 … #B2D3DF).
vec3 glassPalette(float v) {
  v = clamp(v, 0.0, 1.0) * 6.0;
  vec3 c0 = vec3(0.004, 0.020, 0.027), c1 = vec3(0.024, 0.071, 0.102),
       c2 = vec3(0.063, 0.153, 0.200), c3 = vec3(0.137, 0.275, 0.333),
       c4 = vec3(0.278, 0.471, 0.553), c5 = vec3(0.514, 0.678, 0.745),
       c6 = vec3(0.698, 0.827, 0.875);
  vec3 c = mix(c0, c1, clamp(v, 0.0, 1.0));
  c = mix(c, c2, clamp(v - 1.0, 0.0, 1.0));
  c = mix(c, c3, clamp(v - 2.0, 0.0, 1.0));
  c = mix(c, c4, clamp(v - 3.0, 0.0, 1.0));
  c = mix(c, c5, clamp(v - 4.0, 0.0, 1.0));
  return mix(c, c6, clamp(v - 5.0, 0.0, 1.0));
}

// ── mouse influence ───────────────────────────────────────────
// Returns xy = how far to shift the surface lookup (canvas px), z = how
// close the cursor is (0..1, a broad soft falloff — not a visible ring).
vec3 pointerField(vec2 frag) {
  if (uPtr.z <= 0.0) return vec3(0.0);
  vec2 d = frag - uPtr.xy;
  float g = exp(-dot(d, d) / (uPtr.w * uPtr.w)) * uPtr.z;
  // pull the liquid toward the cursor, and drag it along with the motion
  vec2 pull = -d * 0.22;
  vec2 drag = -uPtrVel.xy * 0.09;
  vec2 shift = (pull + drag) * g * uPtrVel.z;
  shift /= 1.0 + length(shift) / (uPtr.w * 0.45);     // soft cap: fast flicks stay smooth
  return vec3(shift, g);
}

void main() {
  vec3 ptr = pointerField(gl_FragCoord.xy);
  vec2 frag = gl_FragCoord.xy + (uStyle == 3 ? vec2(0.0) : ptr.xy);
  float minRes = min(uRes.x, uRes.y);
  vec2 uv = gl_FragCoord.xy / uRes;                  // screen position (not shifted)
  vec2 p = (frag - 0.5 * uRes) / minRes * 1.35;

  // ── 2. normal from the slope ────────────────────────────────
  // (uStyle is uniform, so skipping this for the glass style is safe
  // for the derivatives; the glass evaluates its own surface.)
  float h = 0.0;
  vec2 g = vec2(0.0);
  if (uStyle != 3) {
    h = height(p);
    g = vec2(dFdx(h), dFdy(h)) * minRes / 1.35;      // dh/dp
  }
  vec3 n = normalize(vec3(-g * 0.9, 1.0));

  vec3 L = normalize(vec3(0.55 + uMouse.x * 0.35, 0.65 + uMouse.y * 0.25, 0.55));
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float cavity = smoothstep(-0.28, 0.22, h);           // valleys sit in shadow
  vec3 col;

  if (uStyle == 0) {
    // ── 3a. liquid metal ────────────────────────────────────
    // Chrome is almost all reflection. Steeper normals than the other
    // styles make the reflected lights pinch into thin bright ridges.
    vec3 n2 = normalize(vec3(-g * 1.7, 1.0));
    vec3 R = reflect(vec3(0.0, 0.0, -1.0), n2);
    R.xy += uMouse * vec2(0.12, 0.08);                 // mouse nudges the studio lights
    float I = dot(studio(normalize(R)), vec3(0.4));
    float spec = pow(max(dot(reflect(-L, n2), vec3(0, 0, 1)), 0.0), 80.0);
    float fres = pow(1.0 - clamp(n2.z, 0.0, 1.0), 2.5);
    I = I * mix(0.3, 1.0, cavity) + spec * 1.6 * cavity + fres * 0.35 * smoothstep(-0.1, 0.3, h);
    // Brightness → colour ramp, like hot metal: faint light reads deep
    // copper, mid tones orange-tan, the brightest ridges cream-white.
    // Palette: charcoal-black body, glowing burnt-orange rims,
    // white-hot cores.
    vec3 copper = vec3(0.55, 0.2, 0.06);
    vec3 orange = vec3(1.0, 0.5, 0.18);
    vec3 white  = vec3(1.0, 0.97, 0.94);
    vec3 ramp = mix(copper, orange, smoothstep(0.03, 0.22, I));
    ramp = mix(ramp, white, smoothstep(0.42, 1.0, I));
    col = vec3(0.022, 0.02, 0.02) + ramp * I * 1.15;
    col += vec3(0.04, 0.036, 0.034) * cavity;          // soft charcoal sheen on the body
    col += vec3(1.0, 0.42, 0.1) * smoothstep(0.12, 0.45, I) * (1.0 - smoothstep(0.6, 1.0, I)) * 0.12; // orange glow
    col *= mix(0.2, 1.0, cavity);                      // deep shadows in the troughs
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = max(mix(vec3(lum), col, 1.2 - smoothstep(0.5, 0.9, lum) * 0.2), 0.0); // vivid orange, white stays white
  } else if (uStyle == 3) {
    // ── 3d. liquid light behind stationary fluted glass ─────
    float t = 6.28318530718 * uLoop / 5.0;
    // Layer 2 — glass. Ribs are anchored to the screen; each is a
    // cylindrical lens. Its surface normal across the rib (nx) decides
    // how far sideways the light behind it is pulled.
    float W = uGlass.z;
    float cx = gl_FragCoord.x / W;                     // ribs never move
    float u = fract(cx) - 0.5;                         // -0.5..0.5 across one rib
    float nx = 2.0 * u;
    float nz = sqrt(max(1.0 - nx * nx * 0.92, 0.0));
    float rib = floor(cx);
    float ribVar = fract(sin(rib * 12.9898) * 43758.5453) - 0.5;   // each rib slightly different
    float refr = (-nx * 1.3 + ribVar * 1.6) * W * uGlass.x;      // horizontal refraction, px
    // Layer 3 — the cursor bends and drags the liquid behind the glass.
    vec2 s = vec2(gl_FragCoord.x + refr, gl_FragCoord.y) + ptr.xy;
    vec2 pq = (s - 0.5 * uRes) / minRes;
    // Layer 1 — the light field seen through this point of the rib.
    float f = lightField(pq * vec2(2.15, 1.3), t);   // taller than wide, like the reference
    float v = smoothstep(-0.95, 0.9, f);               // deep shadows .. steel blue
    v = 0.21 + 0.62 * mix(v, v * v * (3.0 - 2.0 * v), 0.5);
    v += 0.12 * smoothstep(0.45, 0.95, f);             // icy highlights on the brightest crests
    // the cursor lights the liquid behind it: bright parts flare icy,
    // shadows stay dark, so it reads as light on metal, not a glow spot
    v += ptr.z * uPtrVel.z * 0.22 * smoothstep(-0.2, 0.8, f);
    col = glassPalette(v);
    // Rib optics: the curved face dims toward its sides, the joint is a
    // dark recess, and a thin specular line runs down the left of each rib.
    col *= 0.62 + 0.45 * nz;
    float px = (0.5 - abs(u)) * W;                     // px to the nearest joint
    col *= mix(0.3, 1.0, smoothstep(0.0, 1.6, px));
    float spec = exp(-pow((u + 0.38) * W / 1.1, 2.0));
    col += vec3(0.70, 0.83, 0.88) * spec * (0.05 + 0.4 * v) * uGlass.y;
    col += vec3(0.70, 0.83, 0.88) * pow(max(nz, 0.0), 24.0) * 0.05 * v * uGlass.y;
    // rib highlights lean toward the cursor's side, as if lit by it
    float side = clamp((uPtr.x - gl_FragCoord.x) / (uPtr.w * 2.0), -1.0, 1.0) * uPtr.z;
    col += vec3(0.70, 0.83, 0.88) * exp(-pow((u - 0.3 * side) * 3.2, 2.0)) * ptr.z * 0.08 * uPtrVel.z * uGlass.y;
  } else if (uStyle == 1) {
    // ── 3b. halftone ────────────────────────────────────────
    // Soft lighting → brightness, then print it with a rotated dot grid:
    // brighter areas get bigger white dots on navy.
    float lum = clamp(pow(diff, 2.4) * mix(0.05, 1.4, cavity), 0.0, 1.0);
    mat2 rot = mat2(0.866, -0.5, 0.5, 0.866);          // 30° screen angle
    vec2 cell = rot * p * uDensity * 0.55;            // coarse screen, like the print
    vec2 f = fract(cell) - 0.5;
    float d = length(f);
    float r = sqrt(lum) * 0.7;                         // dot radius by brightness
    float aa = fwidth(d) * 1.2;
    float dotMask = 1.0 - smoothstep(r - aa, r + aa, d);
    vec3 navy = vec3(0.035, 0.045, 0.10);
    vec3 paper = vec3(0.86, 0.87, 0.92);
    col = mix(navy, paper, dotMask);
    col = mix(col, mix(navy, paper, lum * 0.9), smoothstep(0.3, 0.8, aa)); // fade dots finer than a pixel
  } else {
    // ── 3c. line field ──────────────────────────────────────
    float light = pow(diff, 2.2) * mix(0.12, 1.0, cavity) * 1.35;
    float ang = -0.12 + uScroll * 0.25;
    float phase = dot(p, vec2(-sin(ang), cos(ang))) * uDensity + h * uDensity * 0.5;
    float w = fwidth(phase);
    float stripe = abs(fract(phase) - 0.5) * 2.0;
    float thick = mix(0.10, 0.42, light);
    float lineMask = 1.0 - smoothstep(thick - w, thick + w, stripe);
    lineMask = mix(lineMask, thick, smoothstep(0.35, 0.9, w));
    col = vec3(0.012) + vec3(0.16) * light * light + vec3(0.03) * cavity;
    col += vec3(0.75, 0.765, 0.78) * lineMask * (0.10 + 0.85 * light);
  }

  // ── 4. compose ──────────────────────────────────────────────
  // Keep the hero text readable: darken the left side where it sits.
  float leftDark = (1.0 - smoothstep(0.05, 0.62, uv.x));
  float calm = clamp(leftDark * 0.6, 0.0, 0.75) * (1.0 - uBright);
  col *= 1.0 - calm;

  // Contact heading: a little more light around the center.
  float c = 1.0 - smoothstep(0.0, 0.75, length((uv - vec2(0.5, 0.55)) * vec2(uRes.x / minRes, 1.0)));
  col *= 1.0 + uBright * c * 0.6;

  // Vignette + grain (breaks up banding on dark screens).
  col *= mix(0.6, 1.0, smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.1, 1.0))));
  col += (fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;

  if (uStyle != 3) col = pow(max(col / (1.0 + col * 0.45), 0.0), vec3(0.95));   // filmic-ish tone map
  fragColor = vec4(max(col, 0.0), 1.0);
}
`;
