// ─────────────────────────────────────────────────────────────
// SITE-WIDE SETTINGS
// ─────────────────────────────────────────────────────────────

export const site = {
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
     */
    style: 'liquid' as 'liquid' | 'halftone' | 'lines',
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
