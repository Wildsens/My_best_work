import { Link } from 'react-router-dom';
import { channels } from './portfolio';

export function DirectionTitle({ slug, title }) {
  if (slug !== 'dnd') return title;

  return (
    <>
      <span className="sr-only">{title}</span>
      <span className="dnd-monogram" aria-hidden="true" />
    </>
  );
}

export function openTelegram(event) {
  const app = window.Telegram?.WebApp;
  if (app?.openTelegramLink && (app.initData || (app.platform && app.platform !== 'unknown'))
    && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    app.openTelegramLink(event.currentTarget.href);
  }
}

export function SiteHeader({ isHome = false }) {
  return (
    <header className="shell site-header" id="top" tabIndex={-1}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Link className="site-brand" to="/">WILDSEN</Link>
      <nav className="top-nav" aria-label="Main navigation">
        {isHome ? <a href="#work">Work</a> : <Link to="/#work">Work</Link>}
        {isHome ? <a href="#about">About me</a> : <Link to="/#about">About me</Link>}
        <Link to="/work/designs">Designs</Link>
        <Link to="/work/posts">Posts</Link>
      </nav>
      <a className="button site-cta" href={channels[0].url} target="_blank" rel="noreferrer"
        onClick={openTelegram} aria-label="Wildsen News on Telegram">
        Telegram <span aria-hidden="true">↗</span>
      </a>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <a className="back-to-top" href="#top">Back to top <span aria-hidden="true">↑</span></a>
      </div>
    </footer>
  );
}

export function ProjectLayout({ children, embedded = false }) {
  return (
    <>
      {!embedded && <div className="hero-band"><SiteHeader /></div>}
      <div className="project-band">{children}</div>
      {!embedded && <SiteFooter />}
    </>
  );
}
