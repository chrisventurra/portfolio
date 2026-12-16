import { profile } from '../data/profile';
import { asset } from '../lib/hooks';
import Reveal from './Reveal';

/**
 * Closing section. The page veil drops away here so the liquid chrome
 * returns, slightly brighter (see readBright in LiquidChromeBackground).
 * Links left empty in data/profile.ts show as "coming soon" instead of
 * pointing nowhere.
 */
export default function Contact() {
  const c = profile.contact;
  const links = [
    { label: 'Email', href: c.email ? `mailto:${c.email}` : '', note: c.email },
    { label: 'LinkedIn', href: c.linkedin, note: '' },
    { label: 'GitHub', href: c.github, note: '' },
    { label: 'Resume', href: c.resume ? asset(c.resume) : '', note: 'PDF' },
  ];
  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="container contact__inner">
        <Reveal className="section-head">
          <span className="label label--bright">04</span>
          <span className="section-head__rule" />
          <span className="label">Contact</span>
        </Reveal>
        <Reveal as="h2" id="contact-title" className="contact__title display">
          Let’s build something.
        </Reveal>
        <Reveal as="p" className="contact__line lede" delay={100}>
          Interested in robotics, controls, or mechanical systems? Let’s connect.
        </Reveal>
        <Reveal className="contact__links" delay={180}>
          {links.map((l) =>
            l.href ? (
              <a
                key={l.label}
                className={`btn ${l.label === 'Email' ? 'btn--solid' : ''}`}
                href={l.href}
                {...(l.href.startsWith('http') || l.label === 'Resume' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {l.label}
                {l.note && <span className="btn__note">{l.note}</span>}
              </a>
            ) : (
              <span key={l.label} className="btn" aria-disabled="true" title="Link coming soon">
                {l.label}
                <span className="btn__note">soon</span>
              </span>
            ),
          )}
        </Reveal>
      </div>
    </section>
  );
}
