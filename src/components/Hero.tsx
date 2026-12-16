import { useEffect, useRef, type RefObject } from 'react';
import { profile } from '../data/profile';

/**
 * Shrinks the name's font size until its widest line fits the container,
 * so any name length works on any screen. CSS sets the starting size.
 */
function useFitText(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      const avail = el.clientWidth;
      // Width of the text itself (whole name on one line on desktop,
      // widest line when it wraps on phones).
      const r = document.createRange();
      r.selectNodeContents(el);
      const widest = r.getBoundingClientRect().width;
      if (widest > avail && widest > 0) {
        const size = parseFloat(getComputedStyle(el).fontSize);
        el.style.fontSize = `${Math.floor(size * (avail / widest) * 0.98)}px`;
      }
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement ?? el);
    return () => ro.disconnect();
  }, [ref]);
}

/**
 * Opening screen, laid out like the editorial poster reference:
 * an oversized stretched serif name, a split subtitle line, and a short
 * justified paragraph. Everything is real text, visible immediately;
 * the entrance animation is under a second and skipped with reduced motion.
 */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ');
  const nameRef = useRef<HTMLHeadingElement>(null);
  useFitText(nameRef);
  return (
    <section id="home" className="hero" aria-labelledby="hero-name">
      <div className="hero__inner container">

        <div className="hero__name-wrap hero-in" style={{ ['--i' as string]: 1 }}>
          <h1 id="hero-name" className="hero__name display" ref={nameRef}>
            <span className="hero__first">{first}</span> <span className="hero__last">{rest.join(' ')}</span>
          </h1>
        </div>

        <p className="hero__disciplines serif hero-in" style={{ ['--i' as string]: 2 }}>
          {profile.disciplines.flatMap((d, i) => [
            i > 0 ? (
              <span key={`dot-${i}`} className="hero__dot" aria-hidden="true">
                ·
              </span>
            ) : null,
            <span key={d} className="hero__discipline">
              {d}
            </span>,
          ])}
        </p>

        <div className="hero__body">
          <p className="hero__intro hero-in" style={{ ['--i' as string]: 3 }}>
            {profile.intro}
          </p>
          <div className="hero__actions hero-in" style={{ ['--i' as string]: 4 }}>
            <a className="btn btn--solid" href="#projects">
              Explore Projects <span className="btn__arrow" aria-hidden="true">→</span>
            </a>
            <a className="btn" href="#about">
              About Me
            </a>
          </div>
        </div>

        <div className="hero__foot hero-in" style={{ ['--i' as string]: 5 }}>
          <a className="scroll-cue" href="#projects" aria-label="Scroll to projects">
            <span className="scroll-cue__line" aria-hidden="true" />
            <span className="label">Scroll</span>
          </a>
          <span className="label">University of Virginia · {profile.location}</span>
        </div>
      </div>
    </section>
  );
}
