import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, LayoutGrid, List, Moon, Sun } from 'lucide-react';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { directions, tools } from '../portfolio';
import { useSculpture } from '../Sculpture';
import { transition, tilt } from '../motion';
import AdsCover from '../AdsCover';
import knight from '../assets/wildsen-ad-creative-medium.webp';

const featured = [
  { ...tools.find(tool => tool.to === '/convertor/'), name:'AI Upscaler', type:'Images and video · Runs on your device', to:'/convertor/?mode=ai', cover:'ai' },
  { ...tools.find(tool => tool.to === '/info'), type: 'Dota 2 update tracker', cover: 'doter' },
  { ...tools.find(tool => tool.to === '/tail-bot'), type: 'Telegram bot', cover: 'tail' },
  { ...tools.find(tool => tool.to === '/wildsen-ads'), type: 'Telegram Mini App · Archived', cover: 'ads' },
  { name: 'Wildsen News', type: 'Promotional graphics', to: '/work/designs?preview=wildsen-news', cover: 'news', img: knight },
];

function ThemeSwitch({ light, setLight }) {
  const Icon = light ? Moon : Sun;
  function toggle() {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#101010' : '#f5f6fc');
    setLight(!light);
    try {
      localStorage.setItem('wildsen-theme', theme);
    } catch { /* Storage may be blocked in an embedded browser. */ }
  }
  return (
    <button className="edge-action theme-toggle" type="button"
      onClick={event => transition('theme', toggle, event.currentTarget)}>
      <span className="theme-label">{light ? 'Dark' : 'Light'} mode</span>
      <span><Icon size={19} strokeWidth={1.6} aria-hidden="true" /></span>
    </button>
  );
}

function letters(text, offset) {
  return [...text].map((letter, i) => (
    <span key={i} style={{ '--order': i + offset }}>{letter}</span>
  ));
}

function Intro() {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');
  const { artwork, motionButton } = useSculpture(light);
  return (
    <section className="intro" aria-label="Introduction">
      <div className="signature">
        {artwork}
        <div className="glints" aria-hidden="true">
          {[0, 1, 2].map(i => (
            <svg key={i} viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C13.5 9 15 10.5 24 12 15 13.5 13.5 15 12 24 10.5 15 9 13.5 0 12 9 10.5 10.5 9 12 0Z" />
            </svg>
          ))}
        </div>
        <h1 aria-label="Wildsen">{letters('Wild', 0)}<em>{letters('sen', 4)}</em></h1>
      </div>
      <div className="shell intro-base">
        <Link className="edge-action" to="/#work">
          <span><ArrowDown size={19} strokeWidth={1.6} aria-hidden="true" /></span>
          Explore work
        </Link>
        <p>I’m Makar, a developer and designer building Telegram apps, game tools and visual identities.</p>
        <div className="intro-controls">
          <ThemeSwitch light={light} setLight={setLight} />
          {motionButton}
        </div>
      </div>
    </section>
  );
}

function SelectedWork() {
  const [list, setList] = useState(false);
  function layout(next) {
    if (list !== next) transition('layout', () => setList(next));
  }
  return (
    <section className="shell selection" id="work" aria-labelledby="work-title">
      <div className="selection-header">
        <h2 id="work-title">Selected <em>work</em></h2>
        <div className="view-options" role="group" aria-label="Project layout">
          <button type="button" aria-label="Grid view" aria-pressed={!list} onClick={() => layout(false)}>
            <LayoutGrid size={19} aria-hidden="true" />
          </button>
          <button type="button" aria-label="List view" aria-pressed={list} onClick={() => layout(true)}>
            <List size={21} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul className={list ? 'features is-list' : 'features'}>
        {featured.map(({ name, img, type, to, cover, screens }) => (
          <li key={to}>
            <Link to={to} onPointerMove={list ? undefined : tilt}>
              <div className={'cover cover-' + cover} style={{ '--project': 'cover-' + cover }}>
                {cover === 'ai' && <div className="cover-scale" aria-hidden="true">2<em>×</em> 3<em>×</em> 4<em>×</em></div>}
                {screens ? <AdsCover screens={screens} /> : <img loading="lazy" src={img} width="680" height="680" alt="" />}
              </div>
              <h3>{name}</h3>
              <p>{type}</p>
              <ArrowUpRight aria-hidden="true" strokeWidth={1.5} />
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="All work" id="tools">
        {directions.map(({ slug, title }, i) => (
          <Link key={slug} to={'/work/' + slug}>
            <small aria-hidden="true">0{i + 1}</small>
            <span><DirectionTitle slug={slug} title={title} /></span>
            <ArrowUpRight aria-hidden="true" strokeWidth={1.4} />
          </Link>
        ))}
      </nav>
    </section>
  );
}

export default function Home() {
  return (
    <div id="home">
      <SiteHeader />
      <main id="main-content">
        <Intro />
        <SelectedWork />
        <section className="shell bio" id="about" aria-labelledby="about-title">
          <h2 id="about-title">About <em>me</em></h2>
          <div>
            <p>I’m Makar, also known as Wildsen. I’m 17 and I’ve been learning to code for over five years.</p>
            <p>I build tools for the communities I’m part of, from a Dota 2 bug tracker to bots for Telegram groups. I also design graphics, run Telegram channels and lead Dungeons &amp; Dragons sessions.</p>
            <a href="https://github.com/Wildsens" target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
