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
      <p>{backend ? 'Сервер мини-приложения временно недоступен.' : 'Сервер мини-приложения ещё не подключён.'}</p>
    </div>
  </main>;

  return <div data-wildsen-ads-embed data-api-origin={backend}>
    <div className="hero-band"><p className="shell work-inner" role="status">Загружаем витрины…</p></div>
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
      'Заявка продавца на участие в закрытом тестировании WILDSEN Ads', '',
      'Имя пользователя в Telegram: ' + contact,
      'Каналы и цены:', channels,
      'Желаемый способ оплаты:', payment,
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
      <h2 id="beta-title">Заявка продавца</h2>
      <p>Чтобы открыть свою витрину, заполните форму и отправьте заявку в Telegram.</p>
      <form onSubmit={sendApplication}>
        <label>Имя пользователя в Telegram<input name="contact" autoComplete="off" placeholder="@username" maxLength={120} required /></label>
        <label>Каналы и цены<textarea name="channels" rows={4} maxLength={1800} required /></label>
        <label>Желаемый способ оплаты<input name="payment" maxLength={400} required /></label>
        <label>Комментарий (необязательно)<textarea name="comment" rows={3} maxLength={700} /></label>
        <button className="card-action" type="submit">Открыть заявку в Telegram</button>
      </form>
    </section>
  );
}

export default function WildsenAds() {
  if (window.Telegram?.WebApp?.initData) return <TelegramAds />;

  return (
    <>
      <div className="hero-band"><SiteHeader language="ru" /></div>
      <main className="work-page" id="main-content">
        <div className="hero-band">
          <header className="shell page-intro">
            <Link className="back-link" to="/work/programs">← Программы и скрипты</Link>
            <h1>WILDSEN Ads</h1>
            <p>Сравнивайте условия размещения и заказывайте рекламу в Telegram-каналах. Покупателям подавать заявку не нужно.</p>
            <a className="button button-pink ads-buy" href={adsMiniAppUrl} target="_blank" rel="noreferrer" onClick={openTelegram}>
              Купить рекламу в Telegram <span aria-hidden="true">↗</span>
            </a>
          </header>
        </div>
        <div className="work-body">
          <div className="shell work-inner ads-project">
            <ul>
              <li>Сравнивайте просмотры, цены и форматы размещения.</li>
              <li>Создайте пост с фото и описанием или добавьте ссылку на готовую публикацию в Telegram.</li>
              <li>Сохраните черновик, оставьте комментарий продавцу и откройте счёт в CryptoBot из мини-приложения.</li>
            </ul>
            <BetaApplication />
          </div>
        </div>
      </main>
      <SiteFooter language="ru" />
    </>
  );
}
