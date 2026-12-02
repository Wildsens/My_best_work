import { useEffect, useRef, useState } from "react";
import ChannelViews, { ViewsPreview } from "./ChannelViews.jsx";
import { totalPrice } from "./money.mjs";
import { Action, amount, ExternalLink, Field, Section } from "./ui.jsx";
import { miniHref, runtimeUrl } from "./entry.mjs";

const currencyOrder = ["USDT", "RUB", "UAH"];
function storefrontUrl(seller, mini) {
  const query = "?seller=" + encodeURIComponent(seller.id);
  return mini ? miniHref(query) : "/web" + query;
}

function Avatar({ channel }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="avatar" aria-hidden="true">
      {channel.avatar && !failed
        ? <img src={runtimeUrl(channel.avatar)} alt="" loading="lazy" onError={() => setFailed(true)} />
        : channel.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function Picker({ seller, channel, onPick }) {
  const [duration, setDuration] = useState("");
  const [currencyChoice, setCurrency] = useState("");
  const [addonChoice, setAddon] = useState("");
  const tariff = channel.tariffs.find(item => item.id === duration);
  const available = currencyOrder.filter(code => tariff?.prices[code]);
  const currency = available.includes(currencyChoice) ? currencyChoice : available[0] ?? "";
  const basePrice = tariff?.prices[currency];
  const from = currencyOrder.find(code => tariff?.from?.[code]);
  const addons = channel.addons.filter(item => item.prices[currency]);
  const addon = addons.find(item => item.id === addonChoice);
  const amountDue = basePrice ? totalPrice(basePrice, addon?.prices[currency]) : null;

  function changeDuration(event) {
    const next = channel.tariffs.find(item => item.id === event.target.value);
    setDuration(event.target.value);
    if (!next?.prices[currency]) setCurrency("");
    setAddon("");
  }

  return (
    <div className="picker stack">
      <h4>{channel.name ?? "Прайс продавца"}
        {channel.url && <> <ExternalLink href={channel.url} className="channel-handle">{channel.telegram ? "@" + channel.telegram : "Приглашение в канал"}</ExternalLink></>}
      </h4>
      <div className="picker-fields">
        <Field label="Срок размещения">
          <select value={duration} onChange={changeDuration}>
            <option value="" disabled>Выберите срок</option>
            {channel.tariffs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        {available.length > 1 && (
          <Field label="Валюта">
            <select value={currency} onChange={event => { setCurrency(event.target.value); setAddon(""); }}>
              {available.map(code => <option key={code} value={code}>{code}</option>)}
            </select>
          </Field>
        )}
      </div>
      {tariff && <p className="base-price" aria-live="polite">{basePrice ? "Цена размещения · " + amount(basePrice, currency)
        : from ? "Цена от " + amount(tariff.from[from], from) + " · уточните у продавца" : "Цена уточняется"}</p>}
      {tariff && channel.bulk && <p className="muted">Опт (3 / 5 / 10 постов) · {channel.bulk}</p>}
      {tariff && channel.note && <p className="muted">{channel.note}</p>}
      {basePrice && addons.length > 0 && (
        <Field label="Дополнение (необязательно)">
          <select value={addonChoice} onChange={event => setAddon(event.target.value)}>
            <option value="">Без дополнений</option>
            {addons.map(item => <option key={item.id} value={item.id}>
              {item.name} · {item.prices[currency] === "0" ? "бесплатно" : "+" + amount(item.prices[currency], currency)}
            </option>)}
          </select>
        </Field>
      )}
      <div className="purchase-footer">
        {amountDue && <p className="price-total" aria-live="polite">Итого {amount(amountDue, currency)}</p>}
        {channel.id && !seller.ownsStorefront && <Action className="primary buy-button" disabled={!amountDue || !seller.acceptsOrders} onAction={() => onPick({
          sellerId: seller.id, channelId: channel.id, tariffId: tariff.id, currency, addonId: addon?.id, amount: amountDue,
        }, seller)}>{amountDue === "0" ? "Заказать бесплатно" : "Купить"}</Action>}
        {channel.id && !seller.acceptsOrders && <p className="muted">Продавец ещё не подключил оплату.</p>}
      </div>
    </div>
  );
}

function SellerHeader({ seller, children }) {
  const [copyState, setCopyState] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(seller.startapp);
      setCopyState("Ссылка скопирована");
    } catch {
      setCopyState("manual");
    }
  }

  return (
    <div className="seller-head">
      <div>
        <h3 className="seller-name">{seller.name}</h3>
        {seller.telegram && <ExternalLink href={"https://t.me/" + seller.telegram}>@{seller.telegram}</ExternalLink>}
      </div>
      <div className="actions">
        {children}
        {seller.startapp && seller.mayShare && <button type="button" onClick={copyLink}>Скопировать ссылку</button>}
        {copyState === "manual"
          ? <input aria-label="Ссылка для покупателей" readOnly value={seller.startapp} onFocus={event => event.target.select()} />
          : copyState && <span role="status">{copyState}</span>}
      </div>
    </div>
  );
}

function ChannelGrid({ channels, selectedId, onSelect }) {
  return (
    <div className="channel-grid">
      {channels.map(channel => {
        const content = <><Avatar channel={channel} /><span className="channel-label"><span className="channel-name">{channel.name}</span><ViewsPreview views={channel.views} /></span></>;
        return onSelect ? (
          <button type="button" key={channel.id} className="channel-card" aria-pressed={channel.id === selectedId}
            onClick={() => onSelect(channel.id)}>{content}</button>
        ) : <div key={channel.id} className="channel-card channel-preview">{content}</div>;
      })}
    </div>
  );
}

function SellerPreview({ seller, mini }) {
  return (
    <article className="card">
      <SellerHeader seller={seller}><a className="button primary" href={storefrontUrl(seller, mini)}>Открыть витрину</a></SellerHeader>
      {seller.channels.length ? <ChannelGrid channels={seller.channels.slice(0, 3)} /> : <p className="muted">Каналы уточняются</p>}
      {seller.channels.length > 3 && <a href={storefrontUrl(seller, mini)}>Все каналы ({seller.channels.length})</a>}
    </article>
  );
}

function EmptyChannels({ seller, onPick }) {
  const rateCard = {
    tariffs: seller.rateCard.filter(item => !item.addon),
    addons: seller.rateCard.filter(item => item.addon),
  };
  return (
    <div className="stack">
      <p className="muted">Каналы для заказа уточняются.</p>
      {seller.categories?.length > 0 && (
        <div className="tariffs">
          <table>
            <caption>Категории каналов</caption>
            <thead><tr><th scope="col">Категория</th><th scope="col">Канал</th><th scope="col">Цена</th></tr></thead>
            <tbody>{seller.categories.map(category => (
              <tr key={category}><td>{category}</td><td>Уточняется</td><td>Уточняется</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {rateCard.tariffs.length > 0 && (
        <details className="rate-preview">
          <summary>Посмотреть прайс</summary>
          <Picker seller={seller} channel={rateCard} onPick={onPick} />
        </details>
      )}
    </div>
  );
}

function Storefront({ seller, onPick }) {
  const [selectedId, setSelected] = useState(null);
  const [category, setCategory] = useState(seller.categories?.[0] ?? "");
  const picker = useRef(null);
  const channel = seller.channels.find(item => item.id === selectedId);
  const visibleChannels = category ? seller.channels.filter(item => item.category === category) : seller.channels;
  useEffect(() => {
    if (category && selectedId) picker.current?.scrollIntoView({ block: "nearest" });
  }, [category, selectedId]);
  return (
    <article className="card">
      <SellerHeader seller={seller} />
      {seller.note && <p className="muted">{seller.note}</p>}
      {seller.ownsStorefront && <p className="muted">Это ваша витрина. Входящие заказы доступны в разделе «Продажи».</p>}
      {seller.channels.length ? (
        <div className="stack">
          <h4 className="channel-heading">Выберите канал</h4>
          {seller.categories?.length > 0 && (
            <Field label="Категория">
              <select value={category} onChange={event => { setCategory(event.target.value); setSelected(null); }}>
                {seller.categories.map(name => <option key={name}>{name}</option>)}
              </select>
            </Field>
          )}
          <ChannelGrid channels={visibleChannels} selectedId={selectedId} onSelect={setSelected} />
          {channel
            ? <div key={channel.id} ref={picker} className="stack">
                <Picker seller={seller} channel={channel} onPick={onPick} />
                <ChannelViews channel={channel} />
              </div>
            : null}
        </div>
      ) : <EmptyChannels seller={seller} onPick={onPick} />}
    </article>
  );
}

export default function Catalog({ view, mini, onPick }) {
  if (view.scope) {
    const seller = view.sellers[0];
    const links = (
      <nav className="actions" aria-label="Навигация по витринам">
        {!view.scopeLocked && <a href={mini ? miniHref("?market=all") : "/web"}>Все продавцы</a>}
        {view.signedIn && <a href="#orders">{view.canSell ? "Заказы продавца" : "Мои заказы"}</a>}
      </nav>
    );
    return <Section title="Витрина продавца" controls={links}><Storefront key={seller.id} seller={seller} onPick={onPick} /></Section>;
  }
  return (
    <Section title="Продавцы">
      {view.sellers.map(seller => <SellerPreview key={seller.id} seller={seller} mini={mini} />)}
    </Section>
  );
}
