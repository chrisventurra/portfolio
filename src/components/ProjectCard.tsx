import type { Project } from '../data/types';
import ProjectVisual from './ProjectVisual';
import Reveal from './Reveal';

/**
 * One "exhibit" in the gallery: a large visual panel (interactive scene or
 * image) beside the project's key facts. Even exhibits flip sides on desktop.
 */
export default function ProjectCard({ project, index }: { project: Project; index: number }) {
  const flip = index % 2 === 1;
  const titleId = `exhibit-${project.slug}`;
  return (
    <article className={`exhibit ${flip ? 'exhibit--flip' : ''}`} aria-labelledby={titleId}>
      <Reveal className="exhibit__meta">
        <span className="label label--bright">{project.number}</span>
        <span className="label">{project.kicker}</span>
      </Reveal>

      <Reveal className="exhibit__visual" delay={80}>
        <div className="panel">
          <ProjectVisual project={project} compact />
        </div>
      </Reveal>

      <Reveal className="exhibit__text" delay={160}>
        <p className="label label--bright">{project.period} · {project.context}</p>
        <h3 id={titleId} className="exhibit__title display">
          {project.title}
        </h3>
        <p className="exhibit__summary">{project.summary}</p>

        <dl className="exhibit__facts">
          <div>
            <dt className="label">My role</dt>
            <dd>{project.contribution[0]}</dd>
          </div>
          <div>
            <dt className="label">Challenge</dt>
            <dd>{firstSentence(project.challenge)}</dd>
          </div>
          {project.results[0] && (
            <div>
              <dt className="label">Result</dt>
              <dd>
                <strong>{project.results[0].value}</strong> {project.results[0].label.toLowerCase()}
              </dd>
            </div>
          )}
        </dl>

        <ul className="tags" aria-label="Technologies">
          {project.technologies.slice(0, 7).map((t) => (
            <li key={t} className="tag">
              {t}
            </li>
          ))}
        </ul>

        <a className="btn exhibit__cta" href={`#/projects/${project.slug}`}>
          View Project <span className="btn__arrow" aria-hidden="true">→</span>
          <span className="sr-only">: {project.title}</span>
        </a>
      </Reveal>
    </article>
  );
}

function firstSentence(text: string) {
  const m = text.match(/^.*?[.!?](\s|$)/);
  return m ? m[0].trim() : text;
}
