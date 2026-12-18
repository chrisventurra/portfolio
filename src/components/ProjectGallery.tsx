import { projects } from '../data/projects';
import ProjectCard from './ProjectCard';
import Reveal from './Reveal';

export default function ProjectGallery() {
  return (
    <section id="projects" className="projects veil" style={{ ['--veil' as string]: 0.72 }} aria-labelledby="projects-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="label label--bright">01</span>
          <span className="section-head__rule" />
          <span className="label">Selected work</span>
        </Reveal>
        <Reveal as="h2" id="projects-title" className="section-title display">
          Projects
        </Reveal>
        <Reveal as="p" className="lede muted projects__intro" delay={80}>
          Robots, motors and control loops: each project below pairs the hardware with the math behind it,
          and the interactive panels show how each system behaves.
        </Reveal>

        <div className="exhibits">
          {projects.map((p, i) => (
            <ProjectCard key={p.slug} project={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
