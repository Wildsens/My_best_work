import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Issues from './pages/Info_git_Dota';
import TailBot from './pages/TailBot';
import WildsenAds from './pages/WildsenAds';
import Work from './pages/Work';

export default function App() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const anchor = hash && document.getElementById(hash.slice(1));
    if (anchor) {
      anchor.scrollIntoView();
    } else if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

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
