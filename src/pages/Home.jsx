import { Link } from 'react-router-dom';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { directions } from '../portfolio';
import heroStill from '../assets/evangelion-misato-ritsuko.jpg';

export default function Home() {
  return (
    <>
      <div className="hero-band" id="home">
        <SiteHeader isHome />
        <main id="main-content">
          <section className="shell hero" aria-labelledby="logo">
            <div className="hero-copy">
              <p className="eyebrow">Personal portfolio</p>
              <h1 id="logo">WILDSEN</h1>
              <p className="hero-intro">Programs. Designs.<br />Digital expression.</p>
              <a className="button button-pink" href="#work">
                Explore the work <span aria-hidden="true">↙</span>
              </a>
            </div>
            <img className="hero-art" src={heroStill} width="900" height="720"
              alt="Misato Katsuragi and Ritsuko Akagi at NERV headquarters" fetchPriority="high" />
            <p className="hero-index eyebrow" aria-hidden="true">01–05 / Creative directions</p>
          </section>

          <section className="overview" id="about" aria-labelledby="about-title">
            <div className="shell overview-grid">
              <div className="about-copy">
                <p className="eyebrow" aria-hidden="true">01 / Overview</p>
                <h2 id="about-title">About me</h2>
                <p>I’m Makar. I’m 17 and I’ve been learning programming for over five years.</p>
                <p>I build software, work on designs, run Telegram channels, and lead Dungeons &amp; Dragons sessions as a Dungeon Master.</p>
              </div>
              <div id="work">
                <div className="direction-heading">
                  <h3 className="eyebrow">Selected directions</h3>
                  <span aria-hidden="true">05</span>
                </div>
                <ol className="direction-list">
                  {directions.map(({ slug, title, legacyAnchor }, index) => (
                    <li key={slug} id={legacyAnchor}>
                      <Link to={'/work/' + slug}>
                        <span className="direction-number" aria-hidden="true">0{index + 1}</span>
                        <span className="direction-name">
                          {slug === 'programs' ? <>Programs <em>&amp;</em><br />Scripts</> : (
                            <DirectionTitle slug={slug} title={title} />
                          )}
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
