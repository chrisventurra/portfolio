// Shared types for the content files in this folder.
// You normally only edit profile.ts, projects.ts and skills.ts.

export interface MediaItem {
  /** 'image' or 'video'. Videos should be short, muted .mp4 clips. */
  type: 'image' | 'video';
  /** Path inside /public, e.g. 'media/projects/parr/hero.jpg' (no leading slash). */
  src: string;
  /** Describe what the picture shows, for screen readers. */
  alt: string;
  caption?: string;
  /** Optional still image shown before a video plays. */
  poster?: string;
}

export interface Fact {
  label: string;
  value: string;
  /** Small print under the value: how it was measured, caveats, etc. */
  note?: string;
}

export interface Step {
  title: string;
  body: string;
  /** Optional equation lines in LaTeX, typeset as real math (see lib/tex.ts).
   *  One equation per string; separate side-by-side equations with \\qquad. */
  equations?: string[];
}

export interface ProjectLink {
  label: string;
  url: string;
}

/**
 * Which interactive visual sits in the project's exhibit panel.
 * 'image' just shows heroImage. Add new kinds in components/ProjectVisual.tsx.
 */
export type VisualKind = 'navigation' | 'motor-scan' | 'control-response' | 'image';

export interface Project {
  /** Used in the URL: #/projects/<slug> */
  slug: string;
  /** Shown as the exhibit number, e.g. '01'. */
  number: string;
  title: string;
  /** One-line category shown above the title. */
  kicker: string;
  period: string;
  context: string;
  team: string;
  /** Short description for the gallery (one or two sentences). */
  summary: string;
  /** Longer overview at the top of the detail page. */
  overview: string;
  heroImage: MediaItem;
  /** Set to false to hide the photo shown under the interactive visual on the project page. */
  showHeroPhoto?: boolean;
  visual: VisualKind;
  /**
   * Optional GLB/GLTF model in /public/models. When set, the detail page shows
   * a rotatable 3D viewer (needs `three`, already listed in package.json).
   */
  model?: { src: string; alt: string };
  technologies: string[];
  /** Your individual contribution, as short bullet points. */
  contribution: string[];
  /** The engineering problem. */
  challenge: string;
  /** How the system is put together (one paragraph per item). */
  systemDesign: string[];
  /** Technical approach, broken into steps. */
  approach: Step[];
  results: Fact[];
  lessons: string[];
  /** Optional status line for work still in progress. */
  status?: { label: string; value: string };
  gallery: MediaItem[];
  links: ProjectLink[];
  /**
   * Assets you still plan to add. Shown as dashed "slots" only while running
   * `npm run dev`, so visitors to the live site never see them.
   */
  assetSlots?: string[];
}

export interface Skill {
  name: string;
  /** How the skill shows up in your work. Keep it specific. */
  detail: string;
  /** Slugs of related projects (links appear under the description). */
  projects?: string[];
}

export interface SkillGroup {
  id: string;
  label: string;
  code: string;
  skills: Skill[];
}
