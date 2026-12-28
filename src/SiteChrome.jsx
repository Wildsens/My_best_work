import { Link } from 'react-router-dom';
import avatar from './assets/wildsen.webp';
import { telegramUrl } from './portfolio';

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
    skip: 'Skip to content', telegram: 'Wildsen News on Telegram', top: 'Back to top',
  },
  ru: {
    skip: 'Перейти к содержимому', telegram: 'Wildsen News в Telegram', top: 'Наверх',
  },
};

export function SiteHeader({ language = 'en' }) {
  const labels = siteLabels[language];
  return (
    <header className="shell site-header" id="top" tabIndex={-1}>
      <a className="skip-link" href="#main-content">{labels.skip}</a>
      <Link className="site-brand" to="/"><img src={avatar} alt="" width="38" height="38" />WILDSEN</Link>
      <a className="button site-cta" href={telegramUrl} target="_blank" rel="noreferrer"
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
