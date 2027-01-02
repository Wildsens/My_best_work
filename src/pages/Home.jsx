import { t } from '../i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, LayoutGrid, List } from 'lucide-react';
import { DirectionTitle, SiteFooter, SiteHeader, useLightTheme } from '../SiteChrome';
import { directions, tools } from '../portfolio';
import { useSculpture } from '../Sculpture';
import { resetTilt, transition, tilt } from '../motion';
import AdsCover from '../AdsCover';
import FormatCover from '../FormatCover';
import knight from '../assets/wildsen-ad-creative-medium.webp';

const featured = [
  { ...tools.find(tool => tool.to === '/wildsen-today/'), type:'Android productivity app', cover:'today' },
  { ...tools.find(tool => tool.to === '/upscaler/'), type:'Image and video enlargement', cover:'ai' },
  { ...tools.find(tool => tool.to === '/convertor/'), type:'Media, documents and tables', cover:'formats' },
  { ...tools.find(tool => tool.to === '/info'), type: 'Dota 2 update tracker', cover: 'doter' },
  { ...tools.find(tool => tool.to === '/tail-bot'), type: 'Telegram bot', cover: 'tail' },
  { ...tools.find(tool => tool.to === '/wildsen-ads'), type: 'Telegram Mini App · Archived', cover: 'ads' },
  { name: 'Wildsen News', type: 'Promotional graphics', to: '/work/designs?preview=wildsen-news', cover: 'news', img: knight },
];

function letters(text, offset) {
  return [...text].map((letter, i) => (
    <span key={i} style={{ '--order': i + offset }}>{letter}</span>
  ));
}

function Intro() {
  const light = useLightTheme();
  const { artwork, motionButton, shapeButton } = useSculpture(light);
  return (
    <section className="intro" aria-label={t("Introduction")}>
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
          {t("Explore work")}
        </Link>
        <p>{t("I'm Makar. I build Android apps, browser tools, design visual identities and make Telegram apps.")}</p>
        <div className="intro-controls">
          {shapeButton}
          {motionButton}
        </div>
      </div>
    </section>
  );
}

function SelectedWork() {
  const [list, setList] = useState(() => {
    try { return sessionStorage.getItem('wildsen-layout') === 'list'; } catch { return false; }
  });
  function layout(next) {
    if (list !== next) transition('layout', () => {
      setList(next);
      try { sessionStorage.setItem('wildsen-layout', next ? 'list' : 'grid'); } catch { /* optional */ }
    });
  }
  return (
    <section className="shell selection" id="work" aria-labelledby="work-title">
      <div className="selection-header">
        <h2 id="work-title">{t("Selected")} <em>{t("work")}</em></h2>
        <div className="view-options" role="group" aria-label={t("Project layout")}>
          <button type="button" aria-label={t("Grid view")} aria-pressed={!list} onClick={() => layout(false)}>
            <LayoutGrid size={19} aria-hidden="true" />
          </button>
          <button type="button" aria-label={t("List view")} aria-pressed={list} onClick={() => layout(true)}>
            <List size={21} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="work-shortcuts" aria-label={t("Browse all work")} role="group">
        {directions.map(d=><Link key={d.slug} to={'/work/'+d.slug}>{t(d.title)} <ArrowUpRight size={15}/></Link>)}
      </div>
      <ul className={list ? 'features is-list' : 'features'}>
        {featured.map(({ name, img, type, to, cover, screens }) => (
          <li key={to}>
            <Link to={to}
              onPointerMove={list ? undefined : tilt}
              onPointerLeave={list ? undefined : e => resetTilt(e.currentTarget)}
              onPointerCancel={list ? undefined : e => resetTilt(e.currentTarget)}
              onFocus={list ? undefined : e => resetTilt(e.currentTarget)}
              onBlur={list ? undefined : e => resetTilt(e.currentTarget)}>
              <div className={'cover cover-' + cover} style={{ '--project': 'cover-' + cover }}>
                {cover === 'ai' && <div className="cover-scale" aria-hidden="true">2<em>×</em> 3<em>×</em> 4<em>×</em></div>}
                {cover === 'formats' ? <FormatCover /> : screens ? <AdsCover screens={screens} /> : <img loading="lazy" src={img} width="680" height="680" alt="" />}
              </div>
              <h3>{t(name)}</h3>
              <p>{t(type)}</p>
              <ArrowUpRight aria-hidden="true" strokeWidth={1.5} />
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/work/dnd" className="campaign-link" id="tools">
        <DirectionTitle slug="dnd" title="Dungeons & Dragons" />
        <span>{t("Roll the dice")} <em>{t("for your next session")}</em></span>
        <ArrowUpRight aria-hidden="true" />
      </Link>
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
          <h2 id="about-title">{t("About prefix")} <em>{t("me")}</em></h2>
          <div>
            <p>{t("I’m Makar, also known as Wildsen. I’m 17 and I’ve been learning to code for over five years.")}</p>
            <p>{t("I build tools for the communities I’m part of, from a Dota 2 bug tracker to bots for Telegram groups. I also design graphics, run Telegram channels and lead Dungeons & Dragons sessions.")}</p>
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
