import { t, language, subscribeLanguage } from './i18n';
import { useSyncExternalStore, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import { pageMotion, useReveals } from './motion';
import { findPagePath, getCanonicalUrl, getPageMetadata } from './pageMetadata';

const loadTools = () => import('./pages/Convertor');
const loadWork = () => import('./pages/Work');
const loaders = {
  '/info': () => import('./pages/Info_git_Dota'),
  '/tail-bot': () => import('./pages/TailBot'),
  '/wildsen-ads': () => import('./pages/WildsenAds'),
  '/wildsen-today': () => import('./pages/WildsenToday'),
  '/wildsen-today/setup': () => import('./pages/TodaySetup'),
  '/upscaler': loadTools,
  '/convertor': loadTools,
};

function loaderFor(path) {
  return path.startsWith('/work/') ? loadWork : loaders[findPagePath(path)];
}

function warmLink(event) {
  const link = event.target.closest('a');
  const base = import.meta.env.BASE_URL;
  if (!link || link.origin !== window.location.origin || !link.pathname.startsWith(base)) return;
  loaderFor(link.pathname.slice(base.length - 1))?.().catch(() => {});
}

export default function App() {
  const locale = useSyncExternalStore(subscribeLanguage, language);
  const location = useLocation();
  const [view, setView] = useState(() => ({ location, Page: loaderFor(location.pathname) ? null : Home }));
  const { pathname, search, hash } = view.location;
  const previous = useRef({pathname,hash});
  useReveals(view.Page && pathname);

  useEffect(() => {
    if (navigator.connection?.saveData) return;
    document.addEventListener('pointerover', warmLink);
    document.addEventListener('focusin', warmLink);
    return () => {
      document.removeEventListener('pointerover', warmLink);
      document.removeEventListener('focusin', warmLink);
    };
  }, []);

  // Keep the previous screen intact until the next chunk and its styles are ready.
  useEffect(() => {
    if (view.Page && location.pathname === pathname) {
      if (view.location !== location) setView({ ...view, location });
      return;
    }
    let stale = false;
    let outgoing;
    async function navigate() {
      const load = loaderFor(location.pathname);
      let Page;
      try {
        Page = load ? (await load()).default : Home;
      } catch {
        Page = LoadError;
      }
      if (stale) return;
      if (view.Page) {
        outgoing = pageMotion('leave');
        if (outgoing) await outgoing.finished.catch(() => {});
      }
      if (!stale) setView({ location, Page });
    }
    navigate();
    return () => { stale = true; outgoing?.cancel(); };
  }, [location, pathname, view]);

  useEffect(() => {
    const meta = getPageMetadata(pathname);
    const title = t(meta.title);
    const description = t(meta.description);
    document.documentElement.lang = locale;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', getCanonicalUrl(pathname));
    document.querySelector('meta[property="og:url"]')?.setAttribute('content',getCanonicalUrl(pathname));
  }, [pathname, locale]);

  useLayoutEffect(() => {
    if (!view.Page) return;
    const anchor = hash && document.getElementById(hash.slice(1));
    if (anchor) {
      anchor.scrollIntoView({ behavior: previous.current.pathname === pathname ? 'auto' : 'instant' });
    } else if (previous.current.pathname !== pathname || previous.current.hash) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (previous.current.pathname !== pathname) pageMotion('enter');
    previous.current = {pathname,hash};
  }, [pathname, hash, view.Page]);

  const params = new URLSearchParams(search);
  if (findPagePath(pathname) === '/convertor' && params.get('mode') === 'ai') {
    params.delete('mode');
    return <Navigate replace to={{ pathname:'/upscaler/', search:params.toString(), hash }} />;
  }

  if (/^\/work\/(?:posts|emoji)(?:\/index)?(?:\.html)?\/?$/.test(pathname) || (pathname === '/' && hash === '#channels')) {
    return <Navigate replace to="/#work" />;
  }

  const aliasPath = pathname.endsWith('.html') && findPagePath(pathname);
  if (aliasPath) {
    return <Navigate replace to={{ pathname: aliasPath === '/' ? '/' : `${aliasPath}/`, search, hash }} />;
  }

  const Page = view.Page;
  if (!Page) return <main className="shell hero-band route-loading" role="status">{t("Loading project…")}</main>;
  return <Routes location={view.location}>
    <Route path="/work/:direction" element={<Page key={pathname} />} />
    <Route path="*" element={<Page />} />
  </Routes>;
}

function LoadError() {
  return <main className="shell route-loading" role="alert">{t("Couldn’t load this page.")}
    <a href={window.location.href}>{t("Reload")}</a>
  </main>;
}
