import ImageGallery from '../ImageGallery';
import Dice from './Dice';
import { Link, NavLink, Navigate, useParams } from 'react-router-dom';
import PortfolioGrid from '../PortfolioGrid';
import { DirectionTitle, SiteFooter, SiteHeader } from '../SiteChrome';
import { directions, tools } from '../portfolio';
import infoDoterLogo from '../IMAGES/info-doter-logo.jpg';
import henchmanAvatar from '../IMAGES/tail-avatar.jpg';
import adCreative from '../IMAGES/wildsen-ad-creative.jpg';
import minecraftTemplate from '../IMAGES/minecraft-server-template.jpg';
import infoPreview from '../assets/info-doter-logo-medium.webp';
import botPreview from '../assets/tail-avatar-medium.webp';
import adPreview from '../assets/wildsen-ad-creative-medium.webp';
import minecraftPreview from '../assets/minecraft-server-template-medium.webp';
import valley from '../assets/valley.webp';

const selectedDesigns = [
  {
    slug: 'info-doter',
    title: 'Info Doter logo',
    image: infoDoterLogo,
    thumb: infoPreview,
    alt: 'Black-and-white Info Doter logo with a Dota 2 symbol',
    description: 'Profile artwork for the Info Doter bug tracker.',
  },
  {
    slug: 'henchman',
    title: 'Henchman avatar',
    image: henchmanAvatar,
    thumb: botPreview,
    alt: 'Avatar artwork for the Henchman Telegram bot',
    description: 'Profile artwork for Wildsen’s Henchman, also known as Tail Bot.',
  },
  {
    slug: 'wildsen-news',
    title: 'Wildsen News ad creative',
    image: adCreative,
    thumb: adPreview,
    alt: 'Black-and-white graphic with a knight’s helmet, framed typography and the Wildsen News logo',
    description: 'Promotional post layout for the Wildsen News Telegram channel.',
  },
  {
    slug: 'minecraft',
    title: 'Minecraft server template',
    image: minecraftTemplate,
    thumb: minecraftPreview,
    alt: 'Two Minecraft server graphics with pixel art, purple text and Wildsen-branded side borders',
    description: 'Photoshop template for Minecraft server graphics.',
  },
];

export default function Work() {
  const { direction } = useParams();
  const category = directions.find(item => item.slug === direction);
  if (!category) return <Navigate to="/#work" replace />;

  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/#work">← All work</Link>
            <h1>{direction === 'programs' ? <>Programs <em>&amp; Scripts</em></> : <DirectionTitle slug={category.slug} title={category.title} />}</h1>
            <p>{category.description}</p>
            <nav className="direction-tabs" aria-label="Portfolio directions">
              {directions.map(({ slug, title }) => (
                <NavLink key={slug} to={'/work/' + slug}>{title}</NavLink>
              ))}
            </nav>
          </header>
        </div>
        <div className="work-body">
          <div className="shell work-inner">
            {direction === 'programs' && <PortfolioGrid items={tools} label="Projects" />}
            {direction === 'designs' && <ImageGallery items={selectedDesigns} label="Selected designs" />}
            {direction === 'dnd' && (
              <div className="campaign">
                <img className="campaign-art" src={valley} width="1983" height="793" fetchPriority="high"
                  alt="A traveler holding a lantern looks across a moonlit valley toward a castle." />
                <Dice />
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
