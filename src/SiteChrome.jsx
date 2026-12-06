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

const siteLabels = {
  en: {
    skip: 'Skip to content', navigation: 'Main navigation', work: 'Work', about: 'About me',
    designs: 'Designs', posts: 'Posts', telegram: 'Wildsen News on Telegram', top: 'Back to top',
  },
  ru: {
    skip: 'Перейти к содержимому', navigation: 'Основная навигация', work: 'Работы', about: 'Обо мне',
    designs: 'Дизайн', posts: 'Публикации', telegram: 'Wildsen News в Telegram', top: 'Наверх',
  },
};

export function SiteHeader({ isHome = false, language = 'en' }) {
  const labels = siteLabels[language];
  return (
    <header className="shell site-header" id="top" tabIndex={-1}>
      <a className="skip-link" href="#main-content">{labels.skip}</a>
      <Link className="site-brand" to="/">WILDSEN</Link>
      <nav className="top-nav" aria-label={labels.navigation}>
        {isHome ? <a href="#work">{labels.work}</a> : <Link to="/#work">{labels.work}</Link>}
        {isHome ? <a href="#about">{labels.about}</a> : <Link to="/#about">{labels.about}</Link>}
        <Link to="/work/designs">{labels.designs}</Link>
        <Link to="/work/posts">{labels.posts}</Link>
      </nav>
      <a className="button site-cta" href={channels[0].url} target="_blank" rel="noreferrer"
        onClick={openTelegram} aria-label={labels.telegram}>
        Telegram <span aria-hidden="true">↗</span>
      </a>
    </header>
  );
}

export function SiteFooter({ language = 'en' }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <a className="back-to-top" href="#top">{siteLabels[language].top} <span aria-hidden="true">↑</span></a>
      </div>
    </footer>
  );
}

export function ProjectLayout({ children, embedded = false, className }) {
  return (
    <>
      {!embedded && <div className="hero-band"><SiteHeader /></div>}
      <div className={className ? `project-band ${className}` : 'project-band'}>{children}</div>
      {!embedded && <SiteFooter />}
    </>
  );
}
