import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import mark from './assets/wildsen-mark.svg';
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
    home: 'Index', work: 'Work', about: 'About', skip: 'Skip to content', telegram: 'Wildsen News on Telegram', top: 'Back to top',
  },
  ru: {
    home: 'Главная', work: 'Работы', about: 'Обо мне', skip: 'Перейти к содержимому', telegram: 'Wildsen News в Telegram', top: 'Наверх',
  },
};

export function SiteHeader({ language = 'en' }) {
  const labels = siteLabels[language];
  const { pathname } = useLocation();
  return (
    <header className="shell site-header" id="top" tabIndex={-1}>
      <a className="skip-link" href="#main-content">{labels.skip}</a>
      <Link className="site-brand" to="/" aria-label="WILDSEN">
        <img src={mark} alt="" width="44" height="44" />
      </Link>
      <nav aria-label={language === 'ru' ? 'Навигация' : 'Main'}>
        <Link to="/" aria-current={pathname === '/' ? 'page' : undefined}>{labels.home}</Link>
        <Link to="/#work" className={pathname !== '/' ? 'current' : undefined}>{labels.work}</Link>
        <Link to="/#about">{labels.about}</Link>
      </nav>
      <a className="site-cta" href={telegramUrl} target="_blank" rel="noreferrer"
        onClick={openTelegram} aria-label={labels.telegram}>
        Telegram <ArrowUpRight size={17} aria-hidden="true" />
      </a>
    </header>
  );
}

export function SiteFooter({ language = 'en' }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <a className="footer-channel" href={telegramUrl} target="_blank" rel="noreferrer" onClick={openTelegram}>
          Wildsen News <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <a className="back-to-top" href="#top">{siteLabels[language].top} <ArrowUp size={16} aria-hidden="true" /></a>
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
