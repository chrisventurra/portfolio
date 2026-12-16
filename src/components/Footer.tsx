import { profile } from '../data/profile';

export default function Footer() {
  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    // Move keyboard focus back to the top of the page as well.
    document.getElementById('top-anchor')?.focus();
  };
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <span className="label">© {new Date().getFullYear()} {profile.fullName}</span>
        <span className="label footer__mid">Mechanical Engineering · University of Virginia</span>
        <button type="button" className="footer__top label" onClick={toTop}>
          Back to top <span aria-hidden="true">↑</span>
        </button>
      </div>
    </footer>
  );
}
