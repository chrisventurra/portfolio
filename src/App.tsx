import { useEffect, useRef } from 'react';
import LiquidChromeBackground from './components/LiquidChromeBackground';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import ProjectPage from './pages/ProjectPage';
import { useHash } from './lib/hooks';

/**
 * Routing by URL hash:
 *   #/projects/<slug>  → project detail page
 *   anything else      → home page (and #about etc. scroll to a section)
 */
export default function App() {
  const hash = useHash();
  const match = hash.match(/^#\/projects\/([\w-]+)/);
  const slug = match ? match[1] : null;
  const lastSlug = useRef<string | null>(null);
  const cameFrom = !slug ? lastSlug.current : null;

  useEffect(() => {
    if (slug) window.scrollTo(0, 0);
    lastSlug.current = slug;
  }, [slug]);

  return (
    <>
      <span id="top-anchor" tabIndex={-1} className="sr-only">
        Top of page
      </span>
      <a className="skip-link" href="#main" onClick={(e) => {
        e.preventDefault();
        const m = document.getElementById('main');
        m?.setAttribute('tabindex', '-1');
        m?.focus();
      }}>
        Skip to content
      </a>
      <LiquidChromeBackground />
      <Navbar onProjectPage={!!slug} />
      {slug ? <ProjectPage key={slug} slug={slug} /> : <HomePage key="home" hash={hash} from={cameFrom} />}
      <Footer />
    </>
  );
}
