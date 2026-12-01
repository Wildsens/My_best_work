import { Link, Navigate, useParams } from 'react-router-dom';
import PortfolioGrid from '../PortfolioGrid';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { channels, directions, tools } from '../portfolio';
import infoDoterLogo from '../IMAGES/info-doter-logo.jpg';
import henchmanAvatar from '../IMAGES/tail-avatar.jpg';
import adCreative from '../IMAGES/wildsen-ad-creative.jpg';
import minecraftTemplate from '../IMAGES/minecraft-server-template.jpg';

const selectedDesigns = [
  {
    title: 'Info Doter logo',
    image: infoDoterLogo,
    alt: 'Black-and-white Info Doter logo with a Dota 2 symbol',
    description: 'Profile artwork for the Info Doter bug tracker.',
  },
  {
    title: 'Henchman avatar',
    image: henchmanAvatar,
    alt: 'Avatar artwork for the Henchman Telegram bot',
    description: 'Profile artwork for Wildsen’s Henchman, also known as Tail Bot.',
  },
  {
    title: 'Wildsen News ad creative',
    image: adCreative,
    alt: 'Black-and-white graphic with a knight’s helmet, framed typography and the Wildsen News logo',
    description: 'Promotional post layout for the Wildsen News Telegram channel.',
  },
  {
    title: 'Minecraft server template',
    image: minecraftTemplate,
    alt: 'Two Minecraft server graphics with pixel art, purple text and Wildsen-branded side borders',
    description: 'Photoshop template for Minecraft server graphics.',
  },
];

function DesignGallery() {
  return (
    <section className="design-gallery" aria-label="Selected designs">
      {selectedDesigns.map(({ title, image, alt, description }) => (
        <figure key={title}>
          <a href={image} target="_blank" rel="noreferrer" aria-label={`Open full-size image: ${title}`}>
            <img src={image} alt={alt} loading="lazy" />
          </a>
          <figcaption>
            <h2>{title}</h2>
            <p>{description}</p>
          </figcaption>
        </figure>
      ))}
    </section>
  );
}

export default function Work() {
  const { direction } = useParams();
  const category = directions.find(item => item.slug === direction);
  if (!category) return <Navigate to="/#work" replace />;
  const hasGallery = ['programs', 'posts', 'designs'].includes(direction);

  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/#work">← All directions</Link>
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
