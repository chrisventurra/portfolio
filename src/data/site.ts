// ─────────────────────────────────────────────────────────────
// SITE-WIDE SETTINGS
// ─────────────────────────────────────────────────────────────

export const site = {
  /** Show the equation boxes in each project's "Technical approach" steps.
   *  The equations stay in data/projects.ts; set to true to bring them back. */
  showEquations: true,
  background: {
    /**
     * 'shader' = animated WebGL line-field (default).
     * 'image'  = always show the still image below instead (no WebGL).
     */
    mode: 'shader' as 'shader' | 'image',
    /**
     * Look of the animated background:
     * 'liquid'   = glossy black metal with copper highlights (default)
     * 'halftone' = the folds printed as white dots on navy
     * 'lines'    = fine silver lines bending over the folds
     * 'fluted'   = liquid steel-blue light behind vertical ribbed glass;
     *              loops every 5 s (default)
     */
    /** Fluted style: seconds for the light to complete one full cycle.
     *  5 = the fast reference video; higher = slower and calmer. */
    loopSeconds: 14,
    style: 'fluted' as 'liquid' | 'halftone' | 'lines' | 'fluted',
    /**
     * Mouse / touch interaction (all styles; off for visitors who prefer
     * reduced motion). The cursor acts like a light behind the surface:
     * the liquid bends toward it, brightens, and is dragged along as the
     * cursor moves, then flows back on its own.
     */
    interaction: {
      enabled: true,
      strength: 1, // overall effect (0 = off, 0.5 subtle, 1.5 strong)
      radius: 220, // CSS px: how wide an area the cursor influences
      sensitivity: 1, // how much moving the cursor drags the liquid
      smoothing: 0.12, // seconds of inertia on the cursor (0 = none)
      glassDistortion: 1, // how strongly the glass ribs refract (fluted style)
      reflectionIntensity: 1, // brightness of the rib highlights (fluted style)
      ridges: 23, // glass ribs across the short side of the screen (fluted style)
    },
    /**
     * Still image used while the shader loads, on devices without WebGL,
     * and when mode is 'image'. Replace the file to change the look.
     */
    image: 'media/background/chrome-still.jpg',
  },

  /** Navigation links (id = section id on the home page). */
  nav: [
    { id: 'home', label: 'Home' },
    { id: 'projects', label: 'Projects' },
    { id: 'about', label: 'About' },
    { id: 'skills', label: 'Skills' },
    { id: 'contact', label: 'Contact' },
  ],
};
