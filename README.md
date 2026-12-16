# Chris Ventura: Portfolio

A React + TypeScript + Vite site with a black, line-engraved "liquid chrome"
background, editorial typography, and three interactive engineering scenes.

```
src/
  components/      page sections (Navbar, Hero, ProjectGallery, ProjectCard, About, Skills, Contact, Footer…)
  scenes/          interactive visuals (NavigationScene, MotorScanScene, ControlResponseScene, ModelViewer)
  pages/           HomePage, ProjectPage
  data/            ← YOUR CONTENT: profile.ts, projects.ts, skills.ts, site.ts
  lib/             chromeShader.ts (background shader), hooks.ts, stretch.ts
  styles/          variables.css (colors, fonts), globals.css, sections.css, projects.css
  assets/fonts/    self-hosted fonts (Gloock, Inter, IBM Plex Mono — all SIL Open Font License)
public/
  media/           photos, plots, videos (served as-is)
  models/          GLB / GLTF files
  resume/          your resume PDF
```

---

## 1. Run it on your computer

You need **Node.js 20 or newer** ([nodejs.org](https://nodejs.org)).

```bash
cd chris-ventura-portfolio
npm install        # once, downloads React, Vite, three.js
npm run dev        # starts a local server, open the URL it prints (usually http://localhost:5173)
```

The page reloads automatically when you save a file.

## 2. Build the production version

```bash
npm run build      # type-checks, then writes the finished site to dist/
npm run preview    # serves dist/ locally so you can check it
```

Upload the **contents of `dist/`** to any static host.

## 3. Where your information lives

| What | File |
|---|---|
| Name, intro, About text, education, research, experience, leadership, career interests, email/LinkedIn/GitHub/resume | `src/data/profile.ts` |
| Every project (text, numbers, equations, images, links) | `src/data/projects.ts` |
| Skills and their descriptions | `src/data/skills.ts` |
| Navigation labels, background mode | `src/data/site.ts` |

Links left as `''` in `profile.ts` show as greyed-out "soon" buttons instead of
broken links. Leadership is empty, so that block is hidden until you add entries.

## 4. Add a new project

1. Make a folder: `public/media/projects/<your-slug>/` and put the images in it.
2. In `src/data/projects.ts`, copy one whole `{ … }` project block, paste it where
   you want it in the list, and change the fields. The comments in
   `src/data/types.ts` explain each field.
3. Set `visual: 'image'` to show the `heroImage` in the gallery panel (or use one of
   the existing scenes).

That's all: the gallery exhibit, detail page (`#/projects/<your-slug>`), and
"next project" link are generated automatically.

While `npm run dev` is running, project pages show dashed **asset slots** for
items listed in `assetSlots`, as a to-do list. They never appear on the live site.

## 5. Photos and videos

Put files in `public/media/projects/<slug>/` and reference them **without a leading
slash**:

```ts
gallery: [
  { type: 'image', src: 'media/projects/parr/rviz.jpg', alt: 'RViz view of the saved map', caption: 'Saved SLAM map in RViz' },
  { type: 'video', src: 'media/projects/parr/demo.mp4', poster: 'media/projects/parr/demo-poster.jpg', alt: 'PARR following a user and returning', caption: 'Gesture mission demo' },
],
```

Tips: export photos as JPG around 1600 px wide (quality ~80). Keep videos short
(10–30 s), H.264 MP4, under ~10 MB. Always write `alt` text: it is what screen
readers read aloud.

Portrait: save as `public/media/about/portrait.jpg`, then set
`portrait: 'media/about/portrait.jpg'` in `profile.ts`.

## 6. Add a GLB / GLTF model (e.g. CAD export)

1. Export from your CAD tool as **GLB** (binary glTF). In SolidWorks/Fusion/Onshape, export
   to STEP or OBJ, then convert to GLB with Blender (File → Export → glTF 2.0, format
   "glTF Binary"). Keep it under ~10 MB; decimate in Blender if it's bigger.
2. Put it in `public/models/`, e.g. `public/models/torev.glb`.
3. On the project in `projects.ts`, add:
   ```ts
   model: { src: 'models/torev.glb', alt: 'CAD model of the field mapping positioner' },
   ```

The project page then shows a rotatable 3D viewer under the main visual. three.js is
downloaded **only** on pages that have a model.

## 7. Resume link

Put the PDF in `public/resume/`, e.g. `public/resume/Chris-Ventura-Resume.pdf`, and set
`resume: 'resume/Chris-Ventura-Resume.pdf'` in `profile.ts`.

## 8. Colors and fonts

All design tokens are CSS variables at the top of `src/styles/variables.css`:
`--bg`, `--silver`, `--text`, `--border`, and the others. Change one value and the
whole site follows.

- `--stretch` controls how tall the display serif is (1 = normal, 1.42 = current).
- Fonts are in `src/assets/fonts/`. To swap one, add the `.woff`/`.woff2` file
  there, update the `@font-face` rule, and change `--font-display`, `--font-body`,
  or `--font-mono`.

## 9. The background

The background is a WebGL shader in `src/lib/chromeShader.ts`: one slowly folding
surface that can be drawn three ways. Pick one in `src/data/site.ts`:

```ts
style: 'liquid',   // glossy black metal with cream + copper highlights (default)
style: 'halftone', // the same folds printed as white dots on navy
style: 'lines',    // fine silver lines bending over the folds
```

Easy things to change in `chromeShader.ts` (each step is commented):

| Look | Where |
|---|---|
| Fold size | `p *= 0.78` in `height()` (smaller number = bigger folds) |
| Metal colors | `copper`, `orange`, `cream` in the liquid-metal section |
| Studio lights (where highlights fall) | `studio()` |
| Halftone dot size | `uDensity * 0.55` in the halftone section (smaller = bigger dots) |
| Speed | `time += … * 0.35` in `src/components/LiquidChromeBackground.tsx` |

**Use a still image or video instead:** set `mode: 'image'` in `site.ts` and replace
`public/media/background/chrome-still.jpg`. That image is also the automatic
fallback on devices without WebGL, and it shows briefly while the shader starts.

The background only animates while it is visible (hero and contact), respects
reduced motion, caps its resolution and frame rate, and pauses in hidden tabs.

## 10. The interactive scenes

All three are drawn on a 2D canvas, so they work without WebGL, and they pause when
scrolled off screen. Each is clearly labeled as a simulation.

- **PARR navigation**: `scenes/NavigationScene.tsx`. Room layout is the `OBSTACLES` list
  (meters). A* path planning on an inflated grid, pure-pursuit-style following, and the
  go → hold 3 s → return mission. Runs at 2.5× real time (shown on screen).
- **Torev field mapping**: `scenes/CadScanScene.tsx` renders your real SolidWorks
  assembly (`public/models/torev-system.glb`) with a small built-in WebGL renderer.
  "Run scan" rotates the rail about the NEMA 23 axis, slides the carriage and lowers
  the probe through a 68° cylindrical raster, using positions measured from the
  CAD; the **field values are simulated**. Without WebGL2 it falls back to the
  drawn version in `scenes/MotorScanScene.tsx`.

  **Updating the model after CAD changes:** in SolidWorks, File → Save As → STL
  (Binary, Fine), export all components, then run
  `python3 tools/stl_to_glb.py <folder of STLs> public/models/torev-system.glb`
  (needs Python with numpy). New parts are sorted into moving groups by name;
  edit `GROUP_RULES` / `MATERIAL_RULES` at the top of the script if needed. If the
  rail or pivot moves, update the measured constants at the top of `CadScanScene.tsx`.
- **Exoskeleton PID**: `scenes/ControlResponseScene.tsx`. Integrator plant with
  a 90-PWM deadband, motor lag, and an 80 ms delay. Presets were chosen with an
  offline sweep of the same model: *Low gain* lags (~20° MAE), *Tuned* tracks
  (~3°), *Aggressive* oscillates (~11°).

## 11. Deploy

**Netlify / Vercel (easiest):** push this folder to GitHub, then "Import project".
Build command `npm run build`, output folder `dist`.

**GitHub Pages:** run `npm run build`, then publish the `dist/` folder (for
example with the `gh-pages` package: `npx gh-pages -d dist`). The site uses
relative paths and hash URLs (`#/projects/parr`), so it works from a sub-folder
with no extra setup.

## 12. Things to fill in

- [ ] LinkedIn, GitHub, resume links (`profile.ts`)
- [ ] Portrait (`profile.ts` → `portrait`)
- [ ] Leadership entries (`profile.ts`)
- [ ] PARR: confirm the Nav2 integration status (`projects.ts` → `status`)
- [ ] Torev: Teensy and ESP32 are listed because the brief named them; the technical
      report doesn't mention them, so confirm they belong
- [ ] Exoskeleton: the 1.52° → 1.37° MAE comes from the research slides; confirm it
- [ ] Skills: make the Git and CAD descriptions more specific (`skills.ts`)
- [ ] Project links (GitHub repos, reports) in each project's `links: []`
- [ ] Assets listed in each project's `assetSlots` (photos, RViz, videos, GLB)
