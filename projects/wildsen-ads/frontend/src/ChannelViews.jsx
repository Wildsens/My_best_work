import { useEffect, useState } from "react";
import { ExternalLink } from "./ui.jsx";
import { runtimeUrl } from "./entry.mjs";

const number = new Intl.NumberFormat("ru-RU");
const date = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Kyiv" });
const updated = new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Kyiv" });

export function ViewsPreview({ views }) {
  return views ? <small className="channel-views">~{number.format(views.average)} просмотров / пост{views.source === "tgstat" ? " · TGStat" : ""}</small> : null;
}

export default function ChannelViews({ channel }) {
  const [views, setViews] = useState(channel.views ?? null);
  const [loading, setLoading] = useState(Boolean(channel.telegram));
  const handle = channel.telegram;

  useEffect(() => {
    if (!handle) return;
    const controller = new AbortController();
    fetch(runtimeUrl("/api/channel-stats?handle=" + encodeURIComponent(handle)), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(result => { if (!controller.signal.aborted && result?.views) setViews(result.views); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [handle]);

  const sample = views?.posts;
  return (
    <section className="channel-analytics stack" aria-label="Статистика просмотров">
      <div className="section-head">
        <h4>Просмотры публикаций</h4>
        <div className="actions">
          {handle && <ExternalLink href={"https://t.me/s/" + handle}>Открытое превью Telegram</ExternalLink>}
          {handle && <ExternalLink href={"https://uk.tgstat.com/channel/@" + encodeURIComponent(handle)}>Открыть TGStat</ExternalLink>}
          <ExternalLink href="https://t.me/trustat">Открыть @trustat</ExternalLink>
        </div>
      </div>
      {views ? (
        <>
          <dl className="views-metrics">
            <div><dt>В среднем</dt><dd>~{number.format(views.average)}</dd></div>
            <div><dt>Медиана</dt><dd>~{number.format(views.median)}</dd></div>
            <div><dt>Постов в выборке</dt><dd>{number.format(views.count)}</dd></div>
          </dl>
          <p className="muted">Источник · {views.source === "tgstat" ? "TGStat" : "публичные счётчики Telegram"}. Проверено {updated.format(new Date(views.fetchedAt))} по Киеву.</p>
          {sample?.length > 0 && (
            <details className="rate-preview">
              <summary>Последние публикации и разброс</summary>
              <p>От {number.format(views.min)} до {number.format(views.max)} просмотров в выборке.</p>
              <ol className="post-views">
                {sample.slice(0, 5).map(post => (
                  <li key={post.id}>
                    <ExternalLink href={"https://t.me/" + (views.publicHandle ?? handle) + "/" + post.id}>
                      {date.format(new Date(post.publishedAt))} · #{post.id}
                    </ExternalLink>
                    <span>~{number.format(post.views)} просмотров</span>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      ) : <p className="muted" role="status">{loading ? "Загружаем просмотры…" : "Публичная статистика просмотров недоступна."}</p>}
    </section>
  );
}
