import { ArrowUp, ArrowUpRight, Sun, Moon, Send } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { transition } from './motion';
import ProjectSearch from './ProjectSearch';
import { Link, useLocation } from 'react-router-dom';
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

function subscribe(callback) {
  window.addEventListener('wildsen-theme',callback);
  return () => window.removeEventListener('wildsen-theme',callback);
}
export function useLightTheme() {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'light');
}
function ThemeButton() {
  const light = useLightTheme();
  const label = light ? 'Dark mode' : 'Light mode';
  function toggle() {
    const theme = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#101010' : '#f5f6fc');
    try { localStorage.setItem('wildsen-theme',theme); } catch { /* session only */ }
    window.dispatchEvent(new Event('wildsen-theme'));
  }
  return <button type="button" className="site-theme" aria-label={label} title={label}
    onClick={e=>transition('theme', toggle, e.currentTarget)}>{light ? <Moon size={19}/> : <Sun size={19}/>}</button>;
}

export function SiteHeader({ language = 'en' }) {
  const labels = siteLabels[language];
  const { pathname, hash } = useLocation();
  const section = pathname !== '/' || ['#work','#tools'].includes(hash) ? 'work' : hash==='#about' ? 'about' : 'index';
  return (
    <header className="shell site-header" id="top" tabIndex={-1}>
      <a className="skip-link" href="#main-content">{labels.skip}</a>
      <Link className="site-brand" to="/" aria-label="WILDSEN" />
      <nav aria-label={language === 'ru' ? 'Навигация' : 'Main'}>
        <Link to="/" aria-current={section === 'index' ? 'page' : undefined}>{labels.home}</Link>
        <Link to="/#work" aria-current={section === 'work' ? 'location' : undefined}>{labels.work}</Link>
        <Link to="/#about" aria-current={section === 'about' ? 'location' : undefined}>{labels.about}</Link>
      </nav>
      <div className="site-actions">
      <ProjectSearch />
      <ThemeButton />
      <a className="site-cta" href={telegramUrl} target="_blank" rel="noreferrer"
        onClick={openTelegram} aria-label={labels.telegram}>
        <span>Telegram</span> <ArrowUpRight size={17} aria-hidden="true" /><Send size={17} aria-hidden="true" />
      </a>
      </div>
    </header>
  );
}

export function SiteFooter({ language = 'en' }) {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <Link to="/" className="footer-logo" aria-label="Wildsen home">Wild<em>sen</em></Link>
        <Link to="/work/programs">Projects</Link>
        <a href="https://github.com/Wildsens" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={16}/></a>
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
