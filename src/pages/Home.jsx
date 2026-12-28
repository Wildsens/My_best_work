import { Link } from 'react-router-dom';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { directions } from '../portfolio';
import skyline from '../assets/night-city.webp';
import smallSkyline from '../assets/night-mobile.webp';
import info from '../assets/info-doter-logo.webp';
import tail from '../assets/tail-avatar.webp';
import knight from '../assets/wildsen-ad-creative.webp';
import minecraft from '../assets/minecraft-server-template.webp';

const previews = {
  programs: [info, tail],
  designs: [knight, minecraft],
};
const hints = {
  programs: 'Info Doter, Tail Bot, WILDSEN Ads & Convertor',
  designs: 'Logos, avatars & promotional graphics',
  dnd: 'Dungeons & Dragons sessions',
  emoji: 'No projects yet',
};

export default function Home() {
  return (
    <>
      <div className="hero-band" id="home">
        <SiteHeader />
        <main id="main-content">
          <section className="shell hero hero-night" aria-labelledby="logo">
            <div className="hero-copy">
              <p className="eyebrow">Personal portfolio</p>
              <h1 id="logo">WILDSEN</h1>
              <p className="hero-intro">Programs. Designs.<br />Digital expression.</p>
              <a className="button button-pink" href="#work">
                Explore the work <span aria-hidden="true">↓</span>
              </a>
            </div>
            <img className="hero-art" src={skyline} width="1942" height="809"
              srcSet={`${smallSkyline} 960w, ${skyline} 1942w`} sizes="(max-width: 36rem) 165vw, 100vw"
              alt="Lucy overlooking a neon city under a full moon" fetchPriority="high" />
            <p className="hero-index eyebrow" aria-hidden="true">
              01–{String(directions.length).padStart(2, '0')} / Creative directions
            </p>
          </section>

          <section className="overview" id="about" aria-labelledby="about-title">
            <div className="shell overview-grid">
              <div className="about-copy">
                <p className="eyebrow" aria-hidden="true">01 / Overview</p>
                <h2 id="about-title">About me</h2>
                <p>I’m Makar. I’m 17 and I’ve been learning programming for over five years.</p>
                <p>I build software, work on designs, run Telegram channels, and lead Dungeons &amp; Dragons sessions as a Dungeon Master.</p>
                <a href="https://github.com/Wildsens" className="profile-link">GitHub <span aria-hidden="true">↗</span></a>
              </div>
              <div id="work">
                <div className="direction-heading">
                  <h2 className="eyebrow">Selected directions</h2>
                  <span aria-hidden="true">{String(directions.length).padStart(2, '0')}</span>
                </div>
                <ol className="direction-list">
                  {directions.map(({ slug, title, legacyAnchor }, index) => (
                    <li key={slug} id={legacyAnchor}>
                      <Link to={'/work/' + slug}>
                        <span className="direction-number" aria-hidden="true">0{index + 1}</span>
                        <span className="direction-name">
                          <DirectionTitle slug={slug} title={title} />
                          <small>{hints[slug]}</small>
                        </span>
                        <span className="preview-images" aria-hidden="true">
                          {previews[slug]?.map(image => <img key={image} alt="" src={image} loading="lazy" width="52" height="52" />)}
                        </span>
                        <span className="direction-arrow" aria-hidden="true">↗</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
