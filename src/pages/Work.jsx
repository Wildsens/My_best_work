import { useLayoutEffect, useRef } from 'react';
import { Link, NavLink, Navigate, useParams, useSearchParams } from 'react-router-dom';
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

function DesignGallery() {
  const dialog = useRef(null);
  const [params, setParams] = useSearchParams();
  const index = selectedDesigns.findIndex(item => item.slug === params.get('preview'));
  const current = selectedDesigns[index];
  function setIndex(nextIndex) {
    const updated = new URLSearchParams(params);
    if (nextIndex === null) updated.delete('preview');
    else updated.set('preview', selectedDesigns[nextIndex].slug);
    setParams(updated, { replace: true });
  }
  useLayoutEffect(() => {
    if (current && !dialog.current.open) dialog.current.showModal?.();
    if (!current && dialog.current.open) dialog.current.close();
  }, [current]);
  function step(by) {
    setIndex((index + by + selectedDesigns.length) % selectedDesigns.length);
  }
  function preview(event, i) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    setIndex(i);
  }
  return (
    <section className="design-gallery" aria-label="Selected designs">
      {selectedDesigns.map(({ title, image, thumb, alt, description }, i) => (
        <figure key={title}>
          <a href={image} onClick={event => preview(event, i)} target="_blank" rel="noreferrer"
            aria-haspopup="dialog" aria-label={`Preview ${title}`}>
            <img src={thumb} alt={alt} loading={i === 0 ? 'eager' : 'lazy'} />
          </a>
          <figcaption>
            <h2>{title}</h2>
            <p>{description}</p>
          </figcaption>
        </figure>
      ))}
      <dialog ref={dialog} className="art-viewer" aria-labelledby="art-title" onClose={() => setIndex(null)} onKeyDown={event => {
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}>
        {current && <>
        <div className="viewer-bar">
          <h2 id="art-title" aria-live="polite">{current.title} <span>· {index + 1} / {selectedDesigns.length}</span></h2>
          <button type="button" onClick={() => dialog.current.close()}>Close</button>
        </div>
        <img src={current.image} alt={current.alt} />
        <div className="viewer-bar">
          <button type="button" onClick={() => step(-1)}>Previous</button>
          <a href={current.image} target="_blank" rel="noreferrer">Full size ↗</a>
          <button type="button" onClick={() => step(1)}>Next</button>
        </div>
        </>}
      </dialog>
    </section>
  );
}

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
            <h1><DirectionTitle slug={category.slug} title={category.title} /></h1>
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
            {direction === 'designs' && <DesignGallery />}
            {direction === 'dnd' && (
              <img className="campaign-art" src={valley} width="1983" height="793"
                alt="A traveler holding a lantern looks across a moonlit valley toward a castle." />
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
