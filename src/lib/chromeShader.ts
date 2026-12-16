// ─────────────────────────────────────────────────────────────
// Background shader (WebGL2, GLSL ES 3.00)
//
// One slowly folding surface, three ways to draw it (uStyle):
//   0 = liquid metal  – glossy black chrome with cream highlights and
//                       copper/orange glints on the sharp edges
//   1 = halftone      – the same folds printed as a dot screen
//                       (white dots on deep navy)
//   2 = line field    – fine silver lines bending over the folds
//
// Pipeline per pixel:
//   1. height(p)  – domain-warped noise = big organic folds
//   2. normal     – slope from screen-space derivatives (dFdx/dFdy, free)
//   3. shading    – depends on style (see main)
//   4. compose    – darken behind the hero text, vignette, grain
//
// Cost: 3 fbm calls per pixel; the surface is evaluated only once.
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
uniform int   uStyle;     // 0 liquid, 1 halftone, 2 lines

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

void main() {
  vec2 frag = gl_FragCoord.xy;
  float minRes = min(uRes.x, uRes.y);
  vec2 uv = frag / uRes;
  vec2 p = (frag - 0.5 * uRes) / minRes * 1.35;

  // ── 2. normal from the slope ────────────────────────────────
  float h = height(p);
  vec2 g = vec2(dFdx(h), dFdy(h)) * minRes / 1.35;   // dh/dp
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
    vec3 copper = vec3(0.42, 0.13, 0.04);
    vec3 orange = vec3(1.0, 0.48, 0.16);
    vec3 cream  = vec3(1.0, 0.95, 0.88);
    vec3 ramp = mix(copper, orange, smoothstep(0.04, 0.28, I));
    ramp = mix(ramp, cream, smoothstep(0.38, 0.95, I));
    col = vec3(0.02, 0.014, 0.012) + ramp * I;
    col *= mix(0.2, 1.0, cavity);                      // deep shadows in the troughs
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

  col = col / (1.0 + col * 0.45);              // filmic-ish tone map
  fragColor = vec4(pow(max(col, 0.0), vec3(0.95)), 1.0);
}
`;
