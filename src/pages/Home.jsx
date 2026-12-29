import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, LayoutGrid, List, Moon, Sun } from 'lucide-react';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { directions, tools } from '../portfolio';
import { useSculpture } from '../Sculpture';
import AdsCover from '../AdsCover';
import knight from '../assets/wildsen-ad-creative-medium.webp';

const featured = [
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
    <button className="edge-action theme-toggle" type="button" onClick={toggle}>
      <span className="theme-label">{light ? 'Dark' : 'Light'} mode</span>
      <span><Icon size={19} strokeWidth={1.6} aria-hidden="true" /></span>
    </button>
  );
}

function Intro() {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');
  const { artwork, motionButton } = useSculpture(light);
  return (
    <section className="intro" aria-label="Introduction">
      <div className="signature">
        {artwork}
        <h1>Wild<em>sen</em></h1>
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
  return (
    <section className="shell selection" id="work" aria-labelledby="work-title">
      <div className="selection-header">
        <h2 id="work-title">Selected <em>work</em></h2>
        <div className="view-options" role="group" aria-label="Project layout">
          <button type="button" aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}>
            <LayoutGrid size={19} aria-hidden="true" />
          </button>
          <button type="button" aria-label="List view" aria-pressed={list} onClick={() => setList(true)}>
            <List size={21} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul className={list ? 'features is-list' : 'features'}>
        {featured.map(({ name, img, type, to, cover, screens }) => (
          <li key={to}>
            <Link to={to}>
              <div className={'cover cover-' + cover}>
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
