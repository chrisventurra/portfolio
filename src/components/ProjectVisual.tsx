import { lazy, Suspense } from 'react';
import type { Project } from '../data/types';
import Media from './Media';

// Each scene is split into its own chunk and only loaded when needed.
const NavigationScene = lazy(() => import('../scenes/NavigationScene'));
// Torev: real CAD model (falls back to the drawn MotorScanScene without WebGL2)
const MotorScanScene = lazy(() => import('../scenes/CadScanScene'));
const ControlResponseScene = lazy(() => import('../scenes/ControlResponseScene'));

/**
 * Picks the visual for a project's exhibit panel from `project.visual`.
 * To add a new interactive scene: build it in src/scenes/, add a case
 * below, and add its name to VisualKind in data/types.ts.
 */
export default function ProjectVisual({ project, compact = false }: { project: Project; compact?: boolean }) {
  const fallback = <div className="scene scene--loading" aria-hidden="true"><span className="label">Loading simulation…</span></div>;
  switch (project.visual) {
    case 'navigation':
      return <Suspense fallback={fallback}><NavigationScene compact={compact} /></Suspense>;
    case 'motor-scan':
      return <Suspense fallback={fallback}><MotorScanScene compact={compact} /></Suspense>;
    case 'control-response':
      return <Suspense fallback={fallback}><ControlResponseScene compact={compact} /></Suspense>;
    default:
      return <Media item={project.heroImage} className="media--plate" />;
  }
}
