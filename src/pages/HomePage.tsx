import { useEffect } from 'react';
import Hero from '../components/Hero';
import ProjectGallery from '../components/ProjectGallery';
import About from '../components/About';
import Skills from '../components/Skills';
import Contact from '../components/Contact';

/** The single-page home: hero → projects → about → skills → contact. */
export default function HomePage({ hash, from }: { hash: string; from: string | null }) {
  // Arriving from a project page with "#about" etc.: jump to that section.
  // Coming "Back to projects": land on that project's exhibit.
  useEffect(() => {
    const id = hash.replace('#', '');
    const target = from ? document.getElementById(`exhibit-${from}`)?.closest('article') : id ? document.getElementById(id) : null;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: from ? 'center' : 'start' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main id="main" className="page">
      <Hero />
      <ProjectGallery />
      <About />
      <Skills />
      <Contact />
    </main>
  );
}
