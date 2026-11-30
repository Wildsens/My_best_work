import { Link } from 'react-router-dom';
import { openTelegram, SiteFooter, SiteHeader } from '../SiteChrome';

function BetaApplication() {
  function sendApplication(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const contact = fields.get('contact').trim();
    const channels = fields.get('channels').trim();
    const payment = fields.get('payment').trim();
    const comment = fields.get('comment').trim();
    const message = [
      'Заявка в закрытую бету WILDSEN Ads', '',
      'ТГ для связи: ' + contact,
      'Каналы и цены в них:', channels,
      'Желаемая оплата:', payment,
      ...(comment ? ['Комментарий:', comment] : []),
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
      <h2 id="beta-title">Заявка в закрытый бета-тест</h2>
      <p>Заполните заявку на участие. После открытия Telegram нажмите «Отправить».</p>
      <form onSubmit={sendApplication}>
        <label>ТГ для связи<input name="contact" autoComplete="off" placeholder="@username" maxLength={120} required /></label>
        <label>Каналы и цены в них<textarea name="channels" rows={4} maxLength={1800} required /></label>
        <label>Желаемая оплата<input name="payment" maxLength={400} required /></label>
        <label>Комментарий (необязательно)<textarea name="comment" rows={3} maxLength={700} /></label>
        <button className="card-action" type="submit">Открыть заявку в Telegram</button>
      </form>
    </section>
  );
}

export default function WildsenAds() {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const publicUrl = import.meta.env.VITE_WILDSEN_ADS_URL;
  const miniAppUrl = publicUrl || (local ? import.meta.env.VITE_WILDSEN_ADS_DEMO_URL || 'http://127.0.0.1:8787/mini' : '');
  const isTelegramLink = miniAppUrl.startsWith('https://t.me/');

  return (
    <>
      <div className="hero-band"><SiteHeader /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/work/programs">← Programs &amp; Scripts</Link>
            <h1>WILDSEN Ads</h1>
            <p>A Telegram Mini App for buying ad placements in Telegram channels.</p>
          </header>
        </div>
        <div className="work-body">
          <div className="shell work-inner ads-project">
            <ul>
              <li>Compare channel views, rates, and placement options.</li>
              <li>Write a post with a photo and description, or attach a specific Telegram post by link.</li>
              <li>Save the draft, add a note to the seller, and open the Crypto Pay invoice from the Mini App.</li>
            </ul>
            {miniAppUrl && <a className="card-action" href={miniAppUrl} target="_blank" rel="noreferrer"
              onClick={isTelegramLink ? openTelegram : undefined}>
              {publicUrl ? 'Open Mini App' : 'Open local Mini App'}
            </a>}
            <BetaApplication />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
