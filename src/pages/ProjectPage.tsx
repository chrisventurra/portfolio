import { texToMathML } from '../lib/tex';
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { getProject, projects } from '../data/projects';
import { site } from '../data/site';
import ProjectVisual from '../components/ProjectVisual';
import Media from '../components/Media';
import Reveal from '../components/Reveal';

const ModelViewer = lazy(() => import('../scenes/ModelViewer'));
const SHOW_SLOTS = import.meta.env.DEV; // asset placeholders only while developing

/** Numbered editorial row: label column on the left, content on the right. */
function Row({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <Reveal as="section" className="row" aria-label={title}>
      <div className="row__label">
        <span className="label label--bright">{n}</span>
        <h2 className="row__title">{title}</h2>
      </div>
      <div className="row__body">{children}</div>
    </Reveal>
  );
}

export default function ProjectPage({ slug }: { slug: string }) {
  const project = getProject(slug);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // Move focus to the title so keyboard and screen-reader users land here.
    headingRef.current?.focus({ preventScroll: true });
    document.title = project ? `${project.title} · Chris Ventura` : 'Project not found · Chris Ventura';
    return () => {
      document.title = 'Chris Ventura · Mechanical Engineering, Robotics, Controls';
    };
  }, [project]);

  if (!project) {
    return (
      <main id="main" className="page project container">
        <a className="back label" href="#projects">← Back to Projects</a>
        <h1 className="display project__title" ref={headingRef} tabIndex={-1}>Not found</h1>
        <p className="lede">There is no project at this address.</p>
      </main>
    );
  }

  const i = projects.findIndex((p) => p.slug === slug);
  const next = projects[(i + 1) % projects.length];

  return (
    <main id="main" className="page project">
      <div className="container">
        <a className="back label" href="#projects">
          <span aria-hidden="true">←</span> Back to Projects
        </a>

        {/* 1–2. Title + overview */}
        <header className="project__head">
          <div className="project__index">
            <span className="label label--bright">{project.number}</span>
            <span className="label">{project.kicker}</span>
          </div>
          <h1 className="project__title display" ref={headingRef} tabIndex={-1}>
            {project.title}
          </h1>
          <div className="project__meta">
            <div>
              <span className="label">Period</span>
              <span>{project.period}</span>
            </div>
            <div>
              <span className="label">Context</span>
              <span>{project.context}</span>
            </div>
            <div>
              <span className="label">Team</span>
              <span>{project.team}</span>
            </div>
          </div>
          <p className="lede project__overview">{project.overview}</p>
        </header>

        {/* 3. Main visual */}
        <div className="project__visual">
          <div className="panel panel--large">
            <ProjectVisual project={project} />
          </div>
          {project.visual !== 'image' && project.showHeroPhoto !== false && <Media item={project.heroImage} eager className="project__hero-photo" />}
          {project.model && (
            <Suspense fallback={null}>
              <ModelViewer src={project.model.src} alt={project.model.alt} />
            </Suspense>
          )}
        </div>

        {project.status && (
          <Reveal className="status-note">
            <span className="label label--bright">{project.status.label}</span>
            <p>{project.status.value}</p>
          </Reveal>
        )}

        <div className="rows">
          {/* 4 */}
          <Row n="04" title="Engineering problem">
            <p className="lede">{project.challenge}</p>
          </Row>

          {/* 5 */}
          <Row n="05" title="System design">
            {project.systemDesign.map((p, k) => (
              <p key={k}>{p}</p>
            ))}
          </Row>

          {/* 6 */}
          <Row n="06" title="My contributions">
            <ul className="ticks">
              {project.contribution.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </Row>

          {/* 7 */}
          <Row n="07" title="Technical approach">
            <ol className="steps">
              {project.approach.map((s, k) => (
                <li key={s.title} className="step">
                  <div className="step__head">
                    <span className="label">{String(k + 1).padStart(2, '0')}</span>
                    <h3 className="step__title">{s.title}</h3>
                  </div>
                  <p>{s.body}</p>
                  {site.showEquations && s.equations && (
                    <div
                      className="equation"
                      role="group"
                      aria-label={`Equations for ${s.title}`}
                      dangerouslySetInnerHTML={{ __html: s.equations.map(texToMathML).join('') }}
                    />
                  )}
                </li>
              ))}
            </ol>
          </Row>

          {/* 8 */}
          <Row n="08" title="Results and lessons learned">
            <dl className="readouts">
              {project.results.map((r) => (
                <div key={r.label} className="readout">
                  <dt className="label">{r.label}</dt>
                  <dd>
                    <span className="readout__value">{r.value}</span>
                    {r.note && <span className="readout__note">{r.note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="lessons">
              {project.lessons.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </Row>

          {/* 9 */}
          <Row n="09" title="Technologies used">
            <ul className="tags tags--large">
              {project.technologies.map((t) => (
                <li key={t} className="tag">{t}</li>
              ))}
            </ul>
          </Row>

          {/* 10 */}
          {(project.gallery.length > 0 || (SHOW_SLOTS && project.assetSlots?.length)) && (
            <Row n="10" title="Images and video">
              <div className="gallery">
                {project.gallery.map((m) => (
                  <Media key={m.src} item={m} />
                ))}
                {SHOW_SLOTS &&
                  project.assetSlots?.map((s) => (
                    <div key={s} className="slot">
                      <span className="label">Add asset</span>
                      <span>{s}</span>
                      <span className="label">public/media/projects/{project.slug}/</span>
                    </div>
                  ))}
              </div>
            </Row>
          )}

          {/* 11 */}
          {project.links.length > 0 && (
            <Row n="11" title="Links">
              <div className="link-row">
                {project.links.map((l) => (
                  <a key={l.url} className="btn" href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.label} <span className="btn__arrow" aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            </Row>
          )}
        </div>

        <nav className="project__nav" aria-label="More projects">
          <a className="back label" href="#projects">
            <span aria-hidden="true">←</span> Back to Projects
          </a>
          <a className="next" href={`#/projects/${next.slug}`}>
            <span className="label">Next exhibit · {next.number}</span>
            <span className="next__title display">{next.title}</span>
          </a>
        </nav>
      </div>
    </main>
  );
}
