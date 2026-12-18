import { asset } from '../lib/hooks';
import { profile } from '../data/profile';
import Reveal from './Reveal';

type Entry = { title: string; org: string; period: string; detail: string };

function Timeline({ heading, items }: { heading: string; items: Entry[] }) {
  if (!items.length) return null;
  return (
    <Reveal className="about__block">
      <h3 className="about__block-title label label--bright">{heading}</h3>
      <ul className="about__list">
        {items.map((it) => (
          <li key={it.title} className="about__item">
            <div className="about__item-head">
              <span className="about__item-title">{it.title}</span>
              <span className="label">{it.period}</span>
            </div>
            <span className="about__item-org muted">{it.org}</span>
            <p className="about__item-detail">{it.detail}</p>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

export default function About() {
  return (
    <section id="about" className="about veil" style={{ ['--veil' as string]: 0.8 }} aria-labelledby="about-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="label label--bright">02</span>
          <span className="section-head__rule" />
          <span className="label">Background</span>
        </Reveal>

        <div className="about__grid">
          <div className="about__side">
            <Reveal as="h2" id="about-title" className="section-title display">
              About
            </Reveal>
            <Reveal className="portrait" delay={80}>
              {profile.portrait ? (
                <img src={asset(profile.portrait)} alt={`Portrait of ${profile.name}`} loading="lazy" />
              ) : (
                <div className="portrait__placeholder" role="img" aria-label={`${profile.name} monogram`}>
                  <span className="portrait__mono display">{profile.initials}</span>
                </div>
              )}
              <div className="portrait__caption">
                <span className="label">Fig. A</span>
                <span className="label">{profile.fullName}</span>
              </div>
            </Reveal>
          </div>

          <div className="about__main">
            <Reveal className="about__intro">
              {profile.about.map((p, i) => (
                <p key={i} className={i === 0 ? 'lede' : 'muted'}>
                  {p}
                </p>
              ))}
            </Reveal>

            <Timeline heading="Education" items={profile.education} />
            <Timeline heading="Research" items={profile.research} />
            <Timeline heading="Engineering experience" items={profile.experience} />
            <Timeline heading="Leadership" items={profile.leadership} />

            <Reveal className="about__block">
              <h3 className="about__block-title label label--bright">Career interests</h3>
              <ul className="interests">
                {profile.careerInterests.map((c, i) => (
                  <li key={c}>
                    <span className="label" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    {c}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
