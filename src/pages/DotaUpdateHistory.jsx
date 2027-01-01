import { t, language } from '../i18n';
import { useEffect, useState } from "react";
import { fetchUpdatePage, updateHistoryUrl } from "./dotaUpdates";

const refreshInterval = 10 * 60 * 1000;
const seenKey = "info-doter:seen-update";

const initialFeed = { anchor: null, updates: [], nextPage: null, loading: true, error: false };

function readSeenUpdate() {
    try {
        return localStorage.getItem(seenKey);
    } catch {
        return null;
    }
}

export default function DotaUpdateHistory({ openLink }) {
    const [feed, setFeed] = useState(initialFeed);
    const [seen, setSeen] = useState(readSeenUpdate);
    const [attempt, setAttempt] = useState(0);
    const [olderRequest, setOlderRequest] = useState(null);
    const [olderStatus, setOlderStatus] = useState("idle");

    useEffect(() => {
        const controller = new AbortController();
        let lastRequest = 0;
        let pending = false;

        async function refresh() {
            if (pending || Date.now() - lastRequest < refreshInterval) return;
            pending = true;
            lastRequest = Date.now();
            setFeed(previous => ({ ...previous, error: false }));
            try {
                const latest = await fetchUpdatePage({ signal: controller.signal });
                if (controller.signal.aborted) return;
                setFeed(previous => ({
                    ...(latest.anchor === previous.anchor ? previous : latest),
                    loading: false,
                    error: false,
                }));
            } catch {
                if (!controller.signal.aborted) {
                    setFeed(previous => ({ ...previous, loading: false, error: true }));
                }
            } finally {
                pending = false;
            }
        }

        function refreshVisible() {
            if (document.visibilityState === "visible") refresh();
        }

        refresh();
        const timer = window.setInterval(refreshVisible, refreshInterval);
        document.addEventListener("visibilitychange", refreshVisible);
        return () => {
            controller.abort();
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refreshVisible);
        };
    }, [attempt]);

    useEffect(() => {
        if (!olderRequest) return;
        const controller = new AbortController();
        const { anchor, page } = olderRequest;

        async function loadOlder() {
            try {
                const older = await fetchUpdatePage({ anchor, page, signal: controller.signal });
                if (controller.signal.aborted) return;
                setFeed(previous => {
                    if (previous.anchor !== anchor) return previous;
                    return {
                        ...previous,
                        updates: [...previous.updates, ...older.updates],
                        nextPage: older.nextPage,
                    };
                });
                setOlderStatus("idle");
            } catch {
                if (!controller.signal.aborted) setOlderStatus("error");
            }
        }

        loadOlder();
        return () => controller.abort();
    }, [olderRequest]);

    function viewUpdate(event, update) {
        if (update.sha === feed.updates[0]?.sha) {
            setSeen(update.sha);
            try {
                localStorage.setItem(seenKey, update.sha);
            } catch {
                // Embedded browsers may disable storage.
            }
        }
        openLink(event, update.url);
    }

    const loadingOlder = olderStatus === "loading";

    return (
        <section className="dota-updates" aria-labelledby="dota-updates-title">
            <h2 id="dota-updates-title">{t("Dota 2 update history")}</h2>
            <div role="status">
                {feed.loading && <p>{t("Loading updates…")}</p>}
                {feed.error && <p>{t("Could not refresh updates.")} <a href={updateHistoryUrl} target="_blank"
                    rel="noopener noreferrer" onClick={event => openLink(event, updateHistoryUrl)}>{t("View history on GitHub")}</a>.</p>}
                {!feed.loading && !feed.error && !feed.updates.length && <p>{t("No game updates on this page.")}</p>}
                {olderStatus === "error" && <p>{t("Could not load older updates.")}</p>}
            </div>
            {feed.updates.length > 0 && (
                <ol className="dota-update-list">
                    {feed.updates.map((update, index) => (
                        <li className="dota-update-row" key={update.sha}>
                            <div>
                                <strong>{t("Build")} {update.build}</strong>
                                {index === 0 && seen !== update.sha && <span className="dota-update-unread">{t("New commit")}</span>}
                                <p><time dateTime={update.date.toISOString()}>{update.date.toLocaleDateString(language(), {dateStyle:'medium'})}</time> · <code>{update.sha.slice(0, 7)}</code></p>
                            </div>
                            <a className="card-action" href={update.url} target="_blank" rel="noopener noreferrer"
                                aria-label={`${t("View changes for build")} ${update.build}${t(", commit")} ${update.sha.slice(0, 7)}`}
                                onClick={event => viewUpdate(event, update)}>{t("View changes")}</a>
                        </li>
                    ))}
                </ol>
            )}
            <div className="dota-update-actions">
                {feed.nextPage && <button type="button" className="card-action" disabled={loadingOlder} onClick={() => {
                    setOlderStatus("loading");
                    setOlderRequest({ anchor: feed.anchor, page: feed.nextPage });
                }}>{loadingOlder ? t("Loading older updates…") : t("Load older updates")}</button>}
                {feed.error && <button type="button" className="card-action"
                    onClick={() => setAttempt(value => value + 1)}>{t("Retry refresh")}</button>}
            </div>
        </section>
    );
}
