const maxPosts = 20;
const cacheAge = 6 * 60 * 60 * 1000;
const retryAfter = 30 * 60 * 1000;
const validHandle = value => typeof value === "string" && /^[a-z0-9_]{5,32}$/i.test(value);

function viewCount(text) {
  const match = text.trim().replace(/[\s\u00a0\u202f]/g, "").match(/^(\d+(?:[.,]\d+)?)([KMBКМ])?$/i);
  if (!match) return null;
  const scale = { K: 1e3, К: 1e3, M: 1e6, М: 1e6, B: 1e9 }[match[2]?.toUpperCase()] ?? 1;
  const count = Math.round(Number(match[1].replace(",", ".")) * scale);
  return Number.isSafeInteger(count) ? count : null;
}

export function parseChannelViews(html, handle, now = new Date()) {
  const markers = [...html.matchAll(/<div\b[^>]*class="[^"]*\btgme_widget_message\b[^"]*"[^>]*\bdata-post="([a-z0-9_]+)\/(\d+)"[^>]*>/gi)];
  const requested = handle.toLowerCase();
  const postedBy = new Map(markers.map(marker => [marker[1].toLowerCase(), marker[1]]));
  const canonical = html.match(/<link\s+rel="canonical"\s+href="(?:https:\/\/t\.me)?\/s\/([a-z0-9_]+)(?:\?[^"]*)?"/i)?.[1];
  const publicHandle = postedBy.get(requested) ??
    (canonical?.toLowerCase() === requested && postedBy.size === 1 ? postedBy.values().next().value : null);
  if (!publicHandle) return null;
  const posts = new Map();
  for (const [index, marker] of markers.entries()) {
    if (marker[1].toLowerCase() !== publicHandle.toLowerCase()) continue;
    const content = html.slice(marker.index + marker[0].length, markers[index + 1]?.index);
    const counter = content.match(/<span\b[^>]*class="[^"]*\btgme_widget_message_views\b[^"]*"[^>]*>([^<]+)<\/span>/i);
    const time = [...content.matchAll(/<time\b[^>]*\bdatetime="([^"]+)"/gi)].at(-1);
    const views = counter ? viewCount(counter[1].replace(/&nbsp;|&#160;|&#8239;/gi, " ")) : null;
    const stamp = Date.parse(time?.[1] ?? "");
    const id = Number(marker[2]);
    if (views === null || !Number.isFinite(stamp) || !Number.isSafeInteger(id) || posts.has(id)) continue;
    posts.set(id, { id, views, publishedAt: new Date(stamp).toISOString() });
  }
  return summarizePosts(posts, "telegram-public", publicHandle, now);
}

function summarizePosts(posts, source, publicHandle, now) {
  const sample = [...posts.values()].sort((a, b) => b.id - a.id).slice(0, maxPosts);
  if (!sample.length) return null;
  const views = sample.map(post => post.views).sort((a, b) => a - b);
  const middle = Math.floor(views.length / 2);
  return {
    source,
    publicHandle,
    fetchedAt: now.toISOString(),
    count: views.length,
    average: Math.round(views.reduce((sum, value) => sum + value, 0) / views.length),
    median: views.length % 2 ? views[middle] : Math.round((views[middle - 1] + views[middle]) / 2),
    min: views.at(0),
    max: views.at(-1),
    posts: sample,
  };
}

export async function fetchChannelViews(handle, fetcher = fetch) {
  if (!validHandle(handle)) return null;
  const response = await fetcher("https://t.me/s/" + handle, { redirect: "error", signal: AbortSignal.timeout(6500) });
  if (!response.ok) return null;
  const html = await response.text();
  return html.length <= 2_000_000 ? parseChannelViews(html, handle) : null;
}

export async function fetchTgstatViews(handle, token, fetcher = fetch) {
  if (!validHandle(handle) || !token) return null;
  const url = new URL("https://api.tgstat.ru/channels/posts");
  url.search = new URLSearchParams({ channelId: "@" + handle, token, limit: String(maxPosts), hideDeleted: "1" });
  const response = await fetcher(url.href, { redirect: "error", signal: AbortSignal.timeout(6500) });
  if (!response.ok) return null;
  const result = await response.json();
  const items = result?.response?.items;
  if (result?.status !== "ok" || !Array.isArray(items)) return null;
  const posts = new Map();
  for (const item of items.slice(0, maxPosts)) {
    if (item?.is_deleted === 1 || item?.is_deleted === true) continue;
    const match = typeof item?.link === "string"
      ? item.link.match(/^(?:https:\/\/)?t\.me\/([a-z0-9_]+)\/([1-9]\d*)\/?$/i) : null;
    if (!match || match[1].toLowerCase() !== handle.toLowerCase()) continue;
    const id = Number(match[2]);
    if (!Number.isSafeInteger(id) || posts.has(id) || !Number.isSafeInteger(item.views) || item.views < 0 ||
        !Number.isSafeInteger(item.date) || item.date <= 0 || item.date > 8640000000000) continue;
    posts.set(id, { id, views: item.views, publishedAt: new Date(item.date * 1000).toISOString() });
  }
  return summarizePosts(posts, "tgstat", handle, new Date());
}

export async function fetchAvailableViews(handle, { fetcher, tgstatToken } = {}) {
  const telegram = await fetchChannelViews(handle, fetcher).catch(() => null);
  return telegram ?? await fetchTgstatViews(handle, tgstatToken, fetcher).catch(() => null);
}

export function channelStats({ db, sellers, snapshot, live, fetcher, tgstatToken }) {
  db.exec("CREATE TABLE IF NOT EXISTS wildsen_channel_stats (handle TEXT PRIMARY KEY, data TEXT NOT NULL)");
  const handles = new Map(sellers.flatMap(seller => seller.channels).filter(channel => channel.telegram)
    .map(channel => [channel.telegram.toLowerCase(), channel.telegram]));
  const read = db.prepare("SELECT data FROM wildsen_channel_stats WHERE handle=?");
  const write = db.prepare(`INSERT INTO wildsen_channel_stats VALUES (?, ?)
    ON CONFLICT(handle) DO UPDATE SET data=excluded.data`);
  const inFlight = new Map();
  const retry = new Map();
  function cached(handle) {
    if (!validHandle(handle)) return null;
    const key = handle.toLowerCase();
    const row = read.get(key);
    return row ? JSON.parse(row.data) : snapshot[key] ?? null;
  }
  function summary(handle) {
    const record = cached(handle);
    if (!record) return null;
    const { posts, ...header } = record;
    return header;
  }
  function has(handle) {
    return validHandle(handle) && handles.has(handle.toLowerCase());
  }
  async function get(handle) {
    if (!has(handle)) return null;
    const key = handle.toLowerCase();
    const old = cached(handle);
    const now = Date.now();
    if (!live || (old && now - Date.parse(old.fetchedAt) < cacheAge) || (retry.get(key) ?? 0) > now) return old;
    if (inFlight.has(key)) return inFlight.get(key);
    if (inFlight.size >= 4) return old;
    const loading = fetchAvailableViews(handles.get(key), { fetcher, tgstatToken }).then(record => {
      if (record) {
        write.run(key, JSON.stringify(record));
        return record;
      }
      retry.set(key, Date.now() + retryAfter);
      return old;
    }).catch(() => {
      retry.set(key, Date.now() + retryAfter);
      return old;
    }).finally(() => inFlight.delete(key));
    inFlight.set(key, loading);
    return loading;
  }
  return { summary, has, get };
}
