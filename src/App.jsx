import { useEffect } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Issues from './pages/Info_git_Dota';
import TailBot from './pages/TailBot';
import WildsenAds from './pages/WildsenAds';
import Work from './pages/Work';
import { findPagePath, getCanonicalUrl, getPageMetadata } from './pageMetadata';

export default function App() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    const { title, description, language = 'en' } = getPageMetadata(pathname);
    document.documentElement.lang = language;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', getCanonicalUrl(pathname));
  }, [pathname]);

  useEffect(() => {
    const anchor = hash && document.getElementById(hash.slice(1));
    if (anchor) {
      anchor.scrollIntoView();
    } else if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  const aliasPath = pathname.endsWith('.html') && findPagePath(pathname);
  if (aliasPath) {
    return <Navigate replace to={{ pathname: aliasPath === '/' ? '/' : `${aliasPath}/`, search, hash }} />;
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/info" element={<Issues />} />
      <Route path="/tail-bot" element={<TailBot />} />
      <Route path="/wildsen-ads" element={<WildsenAds />} />
      <Route path="/work/:direction" element={<Work />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
