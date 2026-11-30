import { Link, Navigate, useParams } from 'react-router-dom';
import PortfolioGrid from '../PortfolioGrid';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { channels, directions, tools } from '../portfolio';

function DesignGallery() {
  return (
    <section className="design-gallery" aria-label="Selected designs">
      {tools.filter(item => item.showArtwork).map(item => (
        <Link to={item.to} key={item.name}>
          <img src={item.img} alt="" loading="lazy" />
          <span>{item.name} artwork <span aria-hidden="true">↗</span></span>
        </Link>
      ))}
    </section>
  );
}

export default function Work() {
  const { direction } = useParams();
  const category = directions.find(item => item.slug === direction);
  if (!category) return <Navigate to="/#about" replace />;
  const hasGallery = ['programs', 'posts', 'designs'].includes(direction);

  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/#about">← All directions</Link>
            <h1><DirectionTitle slug={category.slug} title={category.title} /></h1>
            <p>{category.description}</p>
          </header>
        </div>
        {hasGallery && (
          <div className="work-body">
            <div className="shell work-inner">
              {direction === 'programs' && <PortfolioGrid items={tools} label="Projects" />}
              {direction === 'posts' && <PortfolioGrid items={channels} label="Telegram channels" />}
              {direction === 'designs' && <DesignGallery />}
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
