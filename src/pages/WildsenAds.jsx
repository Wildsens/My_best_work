import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { openTelegram, SiteFooter, SiteHeader } from '../SiteChrome';

const adsMiniAppUrl = 'https://t.me/ads_test_2_bot?startapp';

function telegramBackend() {
  try {
    const url = new URL(import.meta.env.VITE_WILDSEN_ADS_BACKEND || 'https://195.133.79.133');
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
      url.hostname === location.hostname && url.protocol === 'http:';
    if (url.origin === url.href.replace(/\/$/, '') && (url.protocol === 'https:' || local)) return url.origin;
  } catch {
    return null;
  }
  return null;
}

function TelegramAds() {
  const backend = telegramBackend();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!backend) return;
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = backend + '/embed/wildsen-ads.css';
    css.crossOrigin = 'anonymous';
    const app = document.createElement('script');
    app.type = 'module';
    app.src = backend + '/embed/wildsen-ads.js';
    app.crossOrigin = 'anonymous';
    const showError = () => setFailed(true);
    css.addEventListener('error', showError);
    app.addEventListener('error', showError);
    document.head.append(css, app);
    return () => {
      css.removeEventListener('error', showError);
      app.removeEventListener('error', showError);
      css.remove();
      app.remove();
    };
  }, [backend]);

  if (!backend || failed) return <main className="hero-band">
    <div className="shell work-inner">
      <h1>WILDSEN Ads</h1>
      <p>{backend ? 'The Mini App server is temporarily unavailable.' : 'The Mini App server is not configured yet.'}</p>
    </div>
  </main>;

  return <div data-wildsen-ads-embed data-api-origin={backend}>
    <div className="hero-band"><p className="shell work-inner" role="status">Loading storefronts…</p></div>
  </div>;
}

function BetaApplication() {
  function sendApplication(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const contact = fields.get('contact').trim();
    const channels = fields.get('channels').trim();
    const payment = fields.get('payment').trim();
    const comment = fields.get('comment').trim();
    const message = [
      'WILDSEN Ads seller beta application', '',
      'Telegram username: ' + contact,
      'Channels and rates:', channels,
      'Preferred payment method:', payment,
      ...(comment ? ['Comment:', comment] : []),
    ].join('\n');
    const href = 'https://t.me/fildsen?text=' + encodeURIComponent(message);
    if (window.Telegram?.WebApp?.initData && window.Telegram.WebApp.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(href);
    } else {
      window.open(href, '_blank', 'noopener,noreferrer');
    }
  }

  return (
    <section className="beta-application" aria-labelledby="beta-title">
      <h2 id="beta-title">Seller beta application</h2>
      <p>To set up your storefront, fill out this form and send your application in Telegram.</p>
      <form onSubmit={sendApplication}>
        <label>Telegram username<input name="contact" autoComplete="off" placeholder="@username" maxLength={120} required /></label>
        <label>Channels and rates<textarea name="channels" rows={4} maxLength={1800} required /></label>
        <label>Preferred payment method<input name="payment" maxLength={400} required /></label>
        <label>Comment (optional)<textarea name="comment" rows={3} maxLength={700} /></label>
        <button className="card-action" type="submit">Open application in Telegram</button>
      </form>
    </section>
  );
}

export default function WildsenAds() {
  if (window.Telegram?.WebApp?.initData) return <TelegramAds />;

  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/work/programs">← Programs &amp; Scripts</Link>
            <h1>WILDSEN Ads</h1>
            <p>Compare placements and order ads from Telegram channels. Buyers can order without a beta application.</p>
            <a className="button button-pink ads-buy" href={adsMiniAppUrl} target="_blank" rel="noreferrer" onClick={openTelegram}>
              Buy an ad in Telegram <span aria-hidden="true">↗</span>
            </a>
          </header>
        </div>
        <div className="work-body">
          <div className="shell work-inner ads-project">
            <ul>
              <li>Compare channel views, rates, and placement options.</li>
              <li>Write a post with a photo and description, or attach a specific Telegram post by link.</li>
              <li>Save the draft, add a note to the seller, and open the Crypto Pay invoice from the Mini App.</li>
            </ul>
            <BetaApplication />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
