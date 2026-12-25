import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { profile, skillGroups } from '../data/profile'
import SocialLinks from './SocialLinks'
import NavCard3D from './NavCard3D'
import Tilt from './Tilt'
import DepthTitle from './DepthTitle'

const ParticleScene = lazy(() => import('./three/ParticleScene'))

const navigation = [
  ['about', 'About', 'A little about me'],
  ['education', 'Education', 'Always learning'],
  ['experience', 'Experience', 'Where I’ve contributed'],
  ['projects', 'Projects', 'Ideas put into practice'],
]

const navigationIcons = {
  about: <><circle cx="12" cy="7" r="3.5" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  experience: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V4h8v3M3 12h18M10 12v3h4v-3" /></>,
  projects: <><path d="m12 3 10 5-10 5L2 8l10-5ZM2 13l10 5 10-5M2 18l10 5 10-5" /></>,
  education: <><path d="m1 8 11-5 11 5-11 5L1 8ZM5 10v8c4 4 10 4 14 0v-8M23 8v10" /></>,
}

const readSection = () => navigation.some(([id]) => id === window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'about'

function About({ go }) {
  const linkedIn = profile.socials.find(link => link.label === 'LinkedIn').href
  return <section className="hero" id="about">
    <p className="hero-kicker"><span className="pulse-dot" aria-hidden="true" />Data science at UC Berkeley</p>
    <DepthTitle text={profile.name} />
    <p className="hero-description">{profile.about}</p>
    <div className="hero-actions">
      <a className="button-primary" href="#projects" onClick={event => go(event, 'projects')}>See my projects</a>
      <a className="button-quiet" href={linkedIn} target="_blank" rel="noreferrer">Connect on LinkedIn</a>
    </div>
    <Tilt className="skills-panel" max={5}>
      {skillGroups.slice(0, 3).map(group => <div className="skill-row" key={group.title}>
        <h3>{group.title}</h3>
        <div className="skill-list">{group.items.slice(0, 7).map(skill => <span className="skill-chip" key={skill}>{skill}</span>)}</div>
      </div>)}
    </Tilt>
  </section>
}

function SectionHeading({ id }) {
  const [, label, caption] = navigation.find(([key]) => key === id)
  return <header className="section-heading"><h2>{label}</h2><p>{caption}</p></header>
}

function Education() {
  return <section className="content-section" id="education">
    <SectionHeading id="education" />
    {profile.education.map(item => <Tilt as="article" className="card education-card" key={item.school}>
      <div className="school-mark tilt-lift" aria-hidden="true"><span>{item.mark}</span></div>
      <div className="education-body tilt-lift-sm">
        <h3>{item.school}</h3>
        <p className="education-degree">{item.degree}</p>
        <p className="meta">{item.location}</p>
        {item.graduation && <p className="meta">{item.graduation}</p>}
        {item.details.length > 0 && <ul className="plain-list">{item.details.map(detail => <li key={detail}>{detail}</li>)}</ul>}
      </div>
      <div className="education-gpa tilt-lift"><span>GPA</span><strong>{item.gpa}</strong></div>
    </Tilt>)}
  </section>
}

function Experience() {
  return <section className="content-section" id="experience">
    <SectionHeading id="experience" />
    <ol className="timeline">{profile.workExperience.map((item, index) => <li key={`${item.company}-${index}`}>
      <Tilt as="article" className="card work-card" max={6}>
        <p className="item-date tilt-lift-sm">{item.date}</p>
        <h3 className="tilt-lift-sm">{item.role}</h3>
        <p className="meta tilt-lift-sm">{item.company}, {item.location}</p>
        <ul className="bullet-list">{item.description.map(point => <li key={point}>{point}</li>)}</ul>
      </Tilt>
    </li>)}</ol>
  </section>
}

function Projects() {
  return <section className="content-section" id="projects">
    <SectionHeading id="projects" />
    <div className="project-list">{profile.projects.map(project => <Tilt as="article" className="card project-card" max={6} key={project.name}>
      <div className="project-body">
        <p className="project-category">{project.category}</p>
        <h3>{project.name}</h3>
        <div className="project-tools">{project.tools.map(tool => <span key={tool}>{tool}</span>)}</div>
        <ul className="bullet-list">{project.description.map(point => <li key={point}>{point}</li>)}</ul>
        <a className="project-link" href={project.href} target="_blank" rel="noreferrer">{project.linkLabel || 'View project'}</a>
      </div>
    </Tilt>)}</div>
  </section>
}

const SECTIONS = { about: About, education: Education, experience: Experience, projects: Projects }

export default function PortfolioPage({ ready = true }) {
  const [active, setActive] = useState(readSection)
  const contentRef = useRef(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => { contentRef.current?.scrollTo({ top: 0, behavior: 'instant' }) }, [active])
  useEffect(() => {
    const syncSection = () => { setActive(readSection()); window.scrollTo({ top: 0, behavior: 'instant' }) }
    window.addEventListener('hashchange', syncSection)
    window.addEventListener('popstate', syncSection)
    return () => {
      window.removeEventListener('hashchange', syncSection)
      window.removeEventListener('popstate', syncSection)
    }
  }, [])

  function navigate(event, id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    setActive(id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const Section = SECTIONS[active]
  const enter = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
      initial: { opacity: 0, rotateY: -14, x: 60, z: -120 },
      animate: { opacity: 1, rotateY: 0, x: 0, z: 0 },
      exit: { opacity: 0, rotateY: 10, x: -40, z: -80 },
    }

  return <div className="site-shell">
    <Suspense fallback={null}><ParticleScene kind={active} ready={ready} reducedMotion={Boolean(reduceMotion)} /></Suspense>
    <div className="portfolio-layout">
      <aside className="navigation-column">
        <nav className="section-navigation" aria-label="Main navigation">
          {navigation.map(([id, label, description], index) => (
            <NavCard3D key={id} href={`#${id}`} active={active === id} onClick={event => navigate(event, id)} icon={navigationIcons[id]} number={index + 1} label={label} description={description} />
          ))}
        </nav>
        <SocialLinks />
      </aside>
      <main ref={contentRef} tabIndex={0} className="content-panel" aria-label={navigation.find(([id]) => id === active)?.[1]}>
        <div className="section-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={active} className="section-motion" {...enter}
              transition={{ duration: reduceMotion ? .2 : .5, ease: [.22, 1, .36, 1] }}
              style={{ transformPerspective: 1400, transformOrigin: '0% 50%' }}>
              <Section go={navigate} />
            </motion.div>
          </AnimatePresence>
        </div>
        <footer><span>© {new Date().getFullYear()} {profile.name}</span><a href="#about" onClick={event => navigate(event, 'about')}>Back to about</a></footer>
      </main>
    </div>
  </div>
}
