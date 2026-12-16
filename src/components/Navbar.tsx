import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/profile';
import { site } from '../data/site';

/**
 * Fixed top navigation.
 * - Transparent over the hero, dark with a thin border after scrolling.
 * - Highlights the section currently on screen.
 * - Compact menu on small screens (Escape closes it, focus returns to the button).
 */
export default function Navbar({ onProjectPage }: { onProjectPage: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState(onProjectPage ? 'projects' : 'home');
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Active section = the one crossing a line 40% down the viewport.
  useEffect(() => {
    if (onProjectPage) {
      setActive('projects');
      return;
    }
    const els = site.nav.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [onProjectPage]);

  useEffect(() => {
    if (!open) return;
    // wait a frame so the panel is visible (hidden elements can't take focus)
    const raf = requestAnimationFrame(() => firstLinkRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className={`nav ${scrolled || onProjectPage ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <div className="nav__inner container">
        <a className="nav__mark" href="#home" aria-label={`${profile.name}, back to top`} onClick={() => setOpen(false)}>
          <span className="nav__name">{profile.name}</span>
        </a>

        <button
          ref={toggleRef}
          className="nav__toggle"
          type="button"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <span className="nav__toggle-lines" aria-hidden="true" />
        </button>

        <nav aria-label="Main">
          <ul id="nav-links" className="nav__links">
            {site.nav.map((n, i) => (
              <li key={n.id}>
                <a
                  ref={i === 0 ? firstLinkRef : undefined}
                  href={`#${n.id}`}
                  className={`nav__link ${active === n.id ? 'is-active' : ''}`}
                  aria-current={active === n.id ? 'true' : undefined}
                  onClick={() => setOpen(false)}
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
