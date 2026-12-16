import { useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { skillGroups } from '../data/skills';
import { getProject } from '../data/projects';
import Reveal from './Reveal';

/**
 * Skills as a small control panel: pick a category (tabs), pick a skill,
 * and the readout explains where it shows up in the projects.
 * Tabs follow the WAI-ARIA pattern: arrow keys move between them.
 */
export default function Skills() {
  const [groupIdx, setGroupIdx] = useState(0);
  const [skillIdx, setSkillIdx] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const group = skillGroups[groupIdx];
  const skill = group.skills[Math.min(skillIdx, group.skills.length - 1)];

  const selectGroup = (i: number) => {
    setGroupIdx(i);
    setSkillIdx(0);
  };
  const onTabKey = (e: RKeyboardEvent, i: number) => {
    const n = skillGroups.length;
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % n;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + n) % n;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = n - 1;
    if (next >= 0) {
      e.preventDefault();
      selectGroup(next);
      tabRefs.current[next]?.focus();
    }
  };

  return (
    <section id="skills" className="skills veil" style={{ ['--veil' as string]: 0.9 }} aria-labelledby="skills-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="label label--bright">03</span>
          <span className="section-head__rule" />
          <span className="label">Toolkit</span>
        </Reveal>
        <Reveal as="h2" id="skills-title" className="section-title display">
          Skills
        </Reveal>

        <Reveal className="console" delay={80}>
          <div className="console__tabs" role="tablist" aria-label="Skill categories" aria-orientation="vertical">
            {skillGroups.map((g, i) => (
              <button
                key={g.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={`tab-${g.id}`}
                role="tab"
                type="button"
                aria-selected={i === groupIdx}
                aria-controls={`panel-${g.id}`}
                tabIndex={i === groupIdx ? 0 : -1}
                className="console__tab"
                onClick={() => selectGroup(i)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                <span className="label">{g.code}</span>
                <span className="console__tab-name">{g.label}</span>
                <span className="console__led" aria-hidden="true" />
              </button>
            ))}
          </div>

          <div className="console__panel" role="tabpanel" id={`panel-${group.id}`} aria-labelledby={`tab-${group.id}`}>
            <div className="console__keys" role="group" aria-label={`${group.label} skills`}>
              {group.skills.map((s, i) => (
                <button
                  key={s.name}
                  type="button"
                  className="console__key"
                  aria-pressed={s.name === skill.name}
                  onClick={() => setSkillIdx(i)}
                >
                  {s.name}
                </button>
              ))}
            </div>

            <div className="console__readout" aria-live="polite">
              <div className="console__readout-head">
                <span className="label">Readout</span>
                <span className="label">{group.code}.{String(group.skills.indexOf(skill) + 1).padStart(2, '0')}</span>
              </div>
              <p className="console__skill serif">{skill.name}</p>
              <p className="console__detail">{skill.detail}</p>
              {skill.projects && skill.projects.length > 0 && (
                <p className="console__used">
                  <span className="label">Used in</span>{' '}
                  {skill.projects.map((slug, i) => {
                    const p = getProject(slug);
                    if (!p) return null;
                    return (
                      <span key={slug}>
                        {i > 0 && ', '}
                        <a href={`#/projects/${slug}`}>{p.title}</a>
                      </span>
                    );
                  })}
                </p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
