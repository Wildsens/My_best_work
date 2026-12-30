import { lazy, Suspense, useEffect, useRef } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import { useReveals } from './motion';
import { findPagePath, getCanonicalUrl, getPageMetadata } from './pageMetadata';

const Issues = lazy(() => import('./pages/Info_git_Dota'));
const TailBot = lazy(() => import('./pages/TailBot'));
const WildsenAds = lazy(() => import('./pages/WildsenAds'));
const Work = lazy(() => import('./pages/Work'));
const Convertor = lazy(() => import('./pages/Convertor'));

export default function App() {
  const { pathname, search, hash } = useLocation();
  const previous = useRef({pathname,hash});
  useReveals(pathname);

  useEffect(() => {
    const { title, description, language = 'en' } = getPageMetadata(pathname);
    document.documentElement.lang = language;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', getCanonicalUrl(pathname));
    document.querySelector('meta[property="og:url"]')?.setAttribute('content',getCanonicalUrl(pathname));
  }, [pathname]);

  useEffect(() => {
    const anchor = hash && document.getElementById(hash.slice(1));
    if (anchor) {
      anchor.scrollIntoView();
    } else if (!hash && (previous.current.pathname !== pathname || previous.current.hash)) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    previous.current = {pathname,hash};
  }, [pathname, hash, search]);

  if (/^\/work\/(?:posts|emoji)(?:\/index)?(?:\.html)?\/?$/.test(pathname) || (pathname === '/' && hash === '#channels')) {
    return <Navigate replace to="/#work" />;
  }

  const aliasPath = pathname.endsWith('.html') && findPagePath(pathname);
  if (aliasPath) {
    return <Navigate replace to={{ pathname: aliasPath === '/' ? '/' : `${aliasPath}/`, search, hash }} />;
  }

  return (
    <Suspense fallback={<main className="shell hero-band route-loading" role="status">Loading project…</main>}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/convertor" element={
        <Suspense fallback={<main className="shell hero-band" role="status">Loading Convertor…</main>}>
          <Convertor />
        </Suspense>
      } />
      <Route path="/info" element={
        <Suspense fallback={<main className="shell hero-band" role="status">Loading Info Doter…</main>}>
          <Issues />
        </Suspense>
      } />
      <Route path="/tail-bot" element={<TailBot />} />
      <Route path="/wildsen-ads" element={<WildsenAds />} />
      <Route path="/work/:direction" element={<Work />} />
      <Route path="*" element={<Home />} />
    </Routes>
    </Suspense>
  );
}
